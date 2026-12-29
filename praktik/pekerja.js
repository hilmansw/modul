// Menjalankan Python (Pyodide) untuk halaman Praktik, di luar halaman utama. Kode mahasiswa tidak bisa menyentuh
// tampilan atau password yang tersimpan, dan kode yang tidak berhenti cukup diakhiri dengan menutup pekerja ini.
const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.mjs";

const FOLDER = "/home/pyodide";
const NAMA = "praktik.py";
/** Batas tulisan per eksekusi, supaya perulangan yang terus mencetak tidak membuat browser macet. */
const BATAS = 100_000;
/** Batas tabel dan gambar per eksekusi. */
const BATAS_TAMPILAN = 60;
/** Pustaka yang tidak ada di daftar Pyodide, jadi dipasang dari PyPI. Nama impor dan nama paketnya sama. */
const PYPI = new Set(["mlxtend", "seaborn", "openpyxl", "xlrd"]);

const kirim = (pesan) => postMessage(pesan);

let tulisan = "";
/** "teks" untuk print, "peringatan" untuk stderr, dibedakan warnanya seperti di notebook. */
let aliran = "teks";
let jumlah = 0;
let jumlahTampilan = 0;
let terakhir = 0;
function kirimTulisan() {
  if (tulisan) kirim({ jenis: aliran, isi: tulisan });
  tulisan = "";
  terakhir = Date.now();
}
function tulis(teks, jenis) {
  if (jumlah >= BATAS) return;
  if (jenis !== aliran) kirimTulisan();
  aliran = jenis;
  const sisa = BATAS - jumlah;
  jumlah += teks.length;
  tulisan += teks.slice(0, sisa);
  if (jumlah >= BATAS) {
    kirimTulisan();
    kirim({ jenis: "terpotong" });
  } else if (Date.now() - terakhir > 60) kirimTulisan();
}
/** Tabel (html) atau gambar (png), ditampilkan sesuai urutannya di antara tulisan. */
function kirimTampilan(jenis, isi) {
  if (++jumlahTampilan > BATAS_TAMPILAN) {
    if (jumlahTampilan === BATAS_TAMPILAN + 1) kirim({ jenis: "terpotong" });
    return;
  }
  kirimTulisan();
  kirim({ jenis, isi });
}
const penulis = (jenis) => {
  const pembaca = new TextDecoder();
  return { write: (isi) => (tulis(pembaca.decode(isi, { stream: true }), jenis), isi.length) };
};

const BANTU = `
import ast, base64, importlib.machinery, io, pprint, sys, traceback, types, warnings

# Peringatan milik Pyodide sendiri, bukan tentang kode mahasiswa
warnings.filterwarnings("ignore", message=".*as_object_map.*")

class InputTidakTersedia(Exception):
    pass

def _tanpa_input(*_):
    raise InputTidakTersedia("input()")

def _gambar(plt):
    for nomor in plt.get_fignums():
        berkas = io.BytesIO()
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", DeprecationWarning)
            gambar = plt.figure(nomor)
            # Dibuat dua kali lebih rapat, lalu ditampilkan setengahnya supaya tajam di layar HP dan laptop
            gambar.savefig(berkas, format="png", dpi=gambar.dpi * 2, bbox_inches="tight")
        _kirim_tampilan("gambar", base64.b64encode(berkas.getvalue()).decode())
    plt.close("all")

def _wakil(nilai, nama):
    if isinstance(nilai, type):
        return None
    try:
        return getattr(nilai, nama)()
    except Exception:
        return None

def _teks(nilai):
    # Mengikuti IPython: isi yang panjang dipecah per baris, dan objek tanpa repr sendiri ditulis lebih pendek
    if type(nilai).__repr__ is object.__repr__:
        return f"<{type(nilai).__module__}.{type(nilai).__qualname__} at {id(nilai):#x}>"
    if type(nilai) in (dict, list, tuple, set):
        return pprint.pformat(nilai, width=79, sort_dicts=False)
    return repr(nilai)

def _tampilkan(*semua, **_):
    """Menampilkan nilai seperti notebook: tabel, lalu gambar, lalu teks biasa."""
    for nilai in semua:
        sys.stdout.flush()
        html = None if type(nilai).__module__.startswith("plotly") else _wakil(nilai, "_repr_html_")
        if isinstance(html, str) and html and len(html) < 2_000_000:
            _kirim_tampilan("html", html)
            continue
        png = _wakil(nilai, "_repr_png_")
        if isinstance(png, tuple):
            png = png[0]
        if isinstance(png, bytes):
            _kirim_tampilan("gambar", base64.b64encode(png).decode())
            continue
        print(_teks(nilai))

class _Html(str):
    def _repr_html_(self):
        return str(self)

def _pasang_ipython():
    # Cukup untuk "from IPython.display import display" yang sering ada di kode notebook
    for nama in ("IPython", "IPython.display"):
        modul = types.ModuleType(nama)
        modul.__spec__ = importlib.machinery.ModuleSpec(nama, None)
        sys.modules[nama] = modul
    tampilan = sys.modules["IPython.display"]
    tampilan.display, tampilan.HTML, tampilan.clear_output = _tampilkan, _Html, lambda *a, **k: None
    sys.modules["IPython"].display = tampilan
    # matplotlib menanyakannya; None berarti kode tidak berjalan di IPython sungguhan
    sys.modules["IPython"].get_ipython = lambda: None
    sys.modules["IPython"].version_info = (9, 0, 0)

_pasang_ipython()

def _siapkan(kode):
    modul = set()
    try:
        for simpul in ast.walk(ast.parse(kode)):
            if isinstance(simpul, ast.Import):
                modul.update(nama.name.split(".")[0] for nama in simpul.names)
            elif isinstance(simpul, ast.ImportFrom) and simpul.module and not simpul.level:
                modul.add(simpul.module.split(".")[0])
    except SyntaxError:
        pass
    return sorted(modul)

def _atur_pustaka():
    if "matplotlib" in sys.modules or _ada("matplotlib"):
        import matplotlib
        matplotlib.use("agg")
        import matplotlib.pyplot as plt
        plt.close("all")
        # Gaya dari eksekusi sebelumnya, misalnya sns.set_theme(), tidak ikut terbawa
        matplotlib.rc_file_defaults()
        matplotlib.use("agg")
        plt.show = lambda *a, **k: _gambar(plt)
    if _ada("pandas"):
        import pandas as pd
        pd.reset_option("^display")
        pd.set_option("display.max_columns", 20)

def _ada(nama):
    import importlib.util
    return importlib.util.find_spec(nama) is not None

def _jalankan(kode):
    import linecache
    linecache.cache["${NAMA}"] = (len(kode), None, kode.splitlines(True), "${NAMA}")
    ruang = {"__name__": "__main__", "__builtins__": __builtins__, "input": _tanpa_input, "display": _tampilkan}
    try:
        pohon = ast.parse(kode, "${NAMA}")
        akhir = None
        # Seperti di notebook, nilai di baris terakhir ditampilkan tanpa print
        if pohon.body and isinstance(pohon.body[-1], ast.Expr):
            akhir = ast.Expression(pohon.body.pop().value)
        exec(compile(pohon, "${NAMA}", "exec"), ruang)
        if akhir is not None:
            nilai = eval(compile(akhir, "${NAMA}", "eval"), ruang)
            # Titik koma di akhir menyembunyikan nilai, sama seperti di notebook
            if nilai is not None and not kode.rstrip().endswith(";"):
                _tampilkan(nilai)
        return None
    except SystemExit:
        return None
    except BaseException as salah:
        jejak = salah.__traceback__
        # Baris milik halaman ini sendiri tidak ditampilkan, hanya kode mahasiswa dan pustakanya
        while jejak and jejak.tb_frame.f_code.co_filename != "${NAMA}":
            jejak = jejak.tb_next
        petunjuk = None
        if isinstance(salah, ModuleNotFoundError):
            petunjuk = "pustaka"
        elif isinstance(salah, FileNotFoundError):
            petunjuk = "berkas"
        elif isinstance(salah, InputTidakTersedia):
            petunjuk = "input"
        return ["".join(traceback.format_exception(type(salah), salah, jejak)).rstrip(), petunjuk]
    finally:
        if "matplotlib.pyplot" in sys.modules:
            _gambar(sys.modules["matplotlib.pyplot"])
        sys.stdout.flush()
        sys.stderr.flush()
`;

let mesin;
async function siapkanMesin() {
  kirim({ jenis: "tahap", tahap: "python" });
  // Diimpor di sini, bukan di awal berkas, karena impor di awal ikut dibatasi aturan keamanan halaman (worker-src)
  const { loadPyodide } = await import(PYODIDE);
  const py = await loadPyodide();
  py.setStdout(penulis("teks"));
  py.setStderr(penulis("peringatan"));
  py.globals.set("_kirim_tampilan", kirimTampilan);
  py.runPython(BANTU);
  return py;
}

async function muatPustaka(py, kode) {
  const daftar = py.globals.get("_siapkan")(kode).toJs();
  const nama = new Set(daftar);
  // scikit-learn memakai kedua pustaka ini tanpa kode mahasiswa mengimpornya
  if (nama.has("sklearn")) {
    nama.add("pandas");
    if (/plot_tree|Display|\.plot\b/.test(kode)) nama.add("matplotlib");
  }
  if (nama.has("pandas") && /\.(plot|hist|boxplot)\b/.test(kode)) nama.add("matplotlib");
  if (/read_excel|to_excel/.test(kode)) nama.add("openpyxl");
  if (nama.has("mlxtend")) ["pandas", "scipy", "sklearn", "matplotlib", "joblib"].forEach((n) => nama.add(n));
  if (/\.style\b/.test(kode)) ["jinja2", "matplotlib"].forEach((n) => nama.add(n));
  if (/\.xls["']/.test(kode)) nama.add("xlrd");
  if (nama.has("seaborn")) ["pandas", "matplotlib", "scipy"].forEach((n) => nama.add(n));

  const ada = py.globals.get("_ada");
  const kurang = [...nama].filter((n) => !ada(n));
  if (kurang.length) {
    const dikenal = kurang.filter((n) => PYPI.has(n));
    const bawaan = kurang.filter((n) => !PYPI.has(n));
    kirim({ jenis: "tahap", tahap: "pustaka", nama: kurang });
    const diam = { messageCallback: () => {}, errorCallback: () => {} };
    // Pyodide mencocokkan nama impor dengan paketnya sendiri; nama yang tidak dikenal dilewati
    if (bawaan.length) await py.loadPackagesFromImports(bawaan.map((n) => `import ${n}`).join("\n"), diam);
    if (dikenal.length) {
      await py.loadPackage("micropip", diam);
      await py.pyimport("micropip").install(dikenal);
    }
    py.runPython("import importlib; importlib.invalidate_caches()");
  }
  // Membuka data dari alamat web, misalnya pd.read_csv("https://...") atau sns.load_dataset("tips")
  if (/https?:\/\/|load_dataset|fetch_/.test(kode)) {
    await py.loadPackage("pyodide-http", { messageCallback: () => {}, errorCallback: () => {} });
    py.runPython("import pyodide_http; pyodide_http.patch_all()");
  }
  py.runPython("_atur_pustaka()");
}

/** Perintah notebook seperti !pip dan %matplotlib bukan Python. Barisnya dikosongkan supaya nomor baris tetap. */
const tanpaPerintah = (kode) => kode.replace(/^[ \t]*[!%].*$/gm, "");

let antrean = Promise.resolve();
addEventListener("message", ({ data }) => {
  antrean = antrean.then(() => kerjakan(data));
});

async function kerjakan({ kode, berkas }) {
  tulisan = "";
  jumlah = 0;
  jumlahTampilan = 0;
  let galat = null;
  let petunjuk = null;
  let mulai;
  try {
    mesin ??= siapkanMesin();
    const py = await mesin;
    for (const { nama, isi } of berkas) py.FS.writeFile(`${FOLDER}/${nama}`, isi);
    const bersih = tanpaPerintah(kode);
    await muatPustaka(py, bersih);
    kirim({ jenis: "tahap", tahap: "jalan" });
    mulai = performance.now();
    const salah = py.globals.get("_jalankan")(bersih);
    if (salah) [galat, petunjuk] = salah.toJs();
  } catch (salah) {
    // Sampai di sini berarti unduhannya gagal, bukan kode mahasiswanya
    mesin = undefined;
    console.error(salah);
    kirim({ jenis: "gagal" });
    return;
  }
  kirimTulisan();
  kirim({ jenis: "selesai", galat, petunjuk: petunjuk ?? null, lama: performance.now() - mulai });
}
