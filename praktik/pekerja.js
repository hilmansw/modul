// Menjalankan Python (Pyodide) untuk halaman Praktik, di luar halaman utama. Kode mahasiswa tidak bisa menyentuh
// tampilan atau password yang tersimpan, dan kode yang tidak berhenti cukup diakhiri dengan menutup pekerja ini.
const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.mjs";

const FOLDER = "/home/pyodide";
const NAMA = "praktik.py";
/** Batas tulisan per eksekusi, supaya perulangan yang terus mencetak tidak membuat browser macet. */
const BATAS = 100_000;
/** Pustaka yang tidak ada di daftar Pyodide, jadi dipasang dari PyPI. Nama impor dan nama paketnya sama. */
const PYPI = new Set(["mlxtend", "seaborn", "openpyxl"]);

const kirim = (pesan) => postMessage(pesan);

let tulisan = "";
let jumlah = 0;
let terakhir = 0;
function kirimTulisan() {
  if (tulisan) kirim({ jenis: "teks", isi: tulisan });
  tulisan = "";
  terakhir = Date.now();
}
function tulis(teks) {
  if (jumlah >= BATAS) return;
  const sisa = BATAS - jumlah;
  jumlah += teks.length;
  tulisan += teks.slice(0, sisa);
  if (jumlah >= BATAS) {
    kirimTulisan();
    kirim({ jenis: "terpotong" });
  } else if (Date.now() - terakhir > 60) kirimTulisan();
}
const penulis = () => {
  const pembaca = new TextDecoder();
  return { write: (isi) => (tulis(pembaca.decode(isi, { stream: true })), isi.length) };
};

const BANTU = `
import ast, base64, io, sys, traceback, warnings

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
            plt.figure(nomor).savefig(berkas, format="png", dpi=110, bbox_inches="tight")
        _kirim_gambar(base64.b64encode(berkas.getvalue()).decode())
    plt.close("all")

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
        plt.show = lambda *a, **k: _gambar(plt)
    if _ada("pandas"):
        import pandas as pd
        pd.set_option("display.width", 200, "display.max_columns", 40)

def _ada(nama):
    import importlib.util
    return importlib.util.find_spec(nama) is not None

def _jalankan(kode):
    import linecache
    linecache.cache["${NAMA}"] = (len(kode), None, kode.splitlines(True), "${NAMA}")
    ruang = {"__name__": "__main__", "__builtins__": __builtins__, "input": _tanpa_input}
    try:
        pohon = ast.parse(kode, "${NAMA}")
        akhir = None
        # Seperti di notebook, nilai di baris terakhir ditampilkan tanpa print
        if pohon.body and isinstance(pohon.body[-1], ast.Expr):
            akhir = ast.Expression(pohon.body.pop().value)
        exec(compile(pohon, "${NAMA}", "exec"), ruang)
        if akhir is not None:
            nilai = eval(compile(akhir, "${NAMA}", "eval"), ruang)
            if nilai is not None:
                print(repr(nilai))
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
  py.setStdout(penulis());
  py.setStderr(penulis());
  py.globals.set("_kirim_gambar", (isi) => {
    kirimTulisan();
    kirim({ jenis: "gambar", isi });
  });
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
  if (nama.has("seaborn")) ["pandas", "matplotlib"].forEach((n) => nama.add(n));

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
