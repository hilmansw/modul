// Menjalankan Python (Pyodide) untuk halaman Praktik, di luar halaman utama. Kode mahasiswa tidak bisa menyentuh
// tampilan atau password yang tersimpan, dan kode yang tidak berhenti cukup diakhiri dengan menutup pekerja ini.
const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.mjs";

const FOLDER = "/home/pyodide";
/** Batas tulisan per eksekusi, supaya perulangan yang terus mencetak tidak membuat browser macet. */
const BATAS = 100_000;
/** Batas tabel dan gambar per eksekusi. */
const BATAS_TAMPILAN = 60;
/** Pustaka yang tidak ada di daftar Pyodide, jadi dipasang dari PyPI. Nama impor dan nama paketnya sama. */
const PYPI = new Set(["mlxtend", "seaborn", "openpyxl", "xlrd"]);

/** Saat memeriksa berkas, kemajuan unduhan tidak dikirim karena tidak ada sel yang menunggunya. */
let senyap = false;
const kirim = (pesan) => {
  if (!senyap) postMessage(pesan);
};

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

class InputNotAvailable(Exception):
    pass

def _tanpa_input(*_):
    raise InputNotAvailable("input()")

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

# Variabel tiap buku kode, supaya sel berikutnya bisa memakai hasil sel sebelumnya
_buku = {}

def _baru(buku):
    ruang = {"__name__": "__main__", "__builtins__": __builtins__, "input": _tanpa_input, "display": _tampilkan}
    _buku[buku] = ruang
    return ruang

def _atur_pustaka(baru):
    if "matplotlib" in sys.modules or _ada("matplotlib"):
        import matplotlib
        matplotlib.use("agg")
        import matplotlib.pyplot as plt
        plt.close("all")
        if baru:
            # Gaya dari buku kode lain, misalnya sns.set_theme(), tidak ikut terbawa
            matplotlib.rc_file_defaults()
            matplotlib.use("agg")
        plt.show = lambda *a, **k: _gambar(plt)
    if _ada("pandas"):
        import pandas as pd
        if baru:
            pd.reset_option("^display")
        pd.set_option("display.max_columns", 20)

def _ada(nama):
    import importlib.util
    return importlib.util.find_spec(nama) is not None

def _jalankan(kode, nama, buku):
    import linecache
    linecache.cache[nama] = (len(kode), None, kode.splitlines(True), nama)
    ruang = _buku.get(buku) or _baru(buku)
    try:
        pohon = ast.parse(kode, nama)
        akhir = None
        # Seperti di notebook, nilai di baris terakhir ditampilkan tanpa print
        if pohon.body and isinstance(pohon.body[-1], ast.Expr):
            akhir = ast.Expression(pohon.body.pop().value)
        exec(compile(pohon, nama, "exec"), ruang)
        if akhir is not None:
            nilai = eval(compile(akhir, nama, "eval"), ruang)
            # Titik koma di akhir menyembunyikan nilai, sama seperti di notebook
            if nilai is not None and not kode.rstrip().endswith(";"):
                _tampilkan(nilai)
        return None
    except SystemExit:
        return None
    except BaseException as salah:
        jejak = salah.__traceback__
        # Baris milik halaman ini sendiri tidak ditampilkan, hanya kode mahasiswa dan pustakanya
        while jejak and jejak.tb_frame.f_code.co_filename != nama:
            jejak = jejak.tb_next
        petunjuk = None
        if isinstance(salah, ModuleNotFoundError):
            petunjuk = "pustaka"
        elif isinstance(salah, FileNotFoundError):
            petunjuk = "berkas"
        elif isinstance(salah, InputNotAvailable):
            petunjuk = "input"
        elif isinstance(salah, NameError):
            petunjuk = "urutan"
        elif isinstance(salah, KeyError):
            petunjuk = "kolom"
        return ["".join(traceback.format_exception(type(salah), salah, jejak)).rstrip(), petunjuk]
    finally:
        if "matplotlib.pyplot" in sys.modules:
            _gambar(sys.modules["matplotlib.pyplot"])
        sys.stdout.flush()
        sys.stderr.flush()

def _cara_csv(nama):
    """Menebak pemisah, encoding, dan tanda desimal, lalu menulisnya sebagai perintah pandas."""
    import json, pandas as pd
    for kode in ("utf-8", "cp1252", "latin-1"):
        try:
            with open(nama, encoding=kode) as berkas:
                isi = berkas.read()
            break
        except UnicodeDecodeError:
            continue
    kepala = next((b for b in isi.splitlines() if b.strip()), "")
    pemisah = max((",", ";", chr(9), "|"), key=kepala.count)
    tambahan = "" if pemisah == "," or not kepala.count(pemisah) else f", sep={json.dumps(pemisah)}"
    if kode != "utf-8":
        tambahan += f", encoding={json.dumps(kode)}"
    awal = f"data = pd.read_csv({json.dumps(nama, ensure_ascii=False)}{tambahan}"
    if pemisah == ";":
        contoh = pd.read_csv(io.StringIO(isi), sep=";", nrows=200, dtype=str, on_bad_lines="skip")
        if any(len(k.dropna()) and k.dropna().str.fullmatch("-?[0-9]+,[0-9]+").mean() > 0.5 for _, k in contoh.items()):
            awal += ', decimal=","'
    return [awal + ")", awal + ', on_bad_lines="skip")']

def _cara_json(nama):
    import json
    n = json.dumps(nama, ensure_ascii=False)
    try:
        with open(nama, encoding="utf-8") as berkas:
            isi = json.load(berkas)
    except json.JSONDecodeError:
        return [f"data = pd.read_json({n}, lines=True)"]
    kunci = ""
    if isinstance(isi, dict):
        kunci = next((f"[{json.dumps(k, ensure_ascii=False)}]" for k, v in isi.items() if isinstance(v, list) and v and isinstance(v[0], dict)), "")
        isi = isi[json.loads(kunci[1:-1])] if kunci else isi
    if not kunci and not (isinstance(isi, list) and any(isinstance(v, dict) for b in isi[:50] if isinstance(b, dict) for v in b.values())):
        return [f"data = pd.read_json({n})"]
    return [f"with open({n}, encoding=\\"utf-8\\") as file:\\n    data = pd.json_normalize(json.load(file){kunci})"]

def _tanggal(kata, isi):
    import pandas as pd
    if pd.api.types.is_datetime64_any_dtype(isi):
        return True
    if pd.api.types.is_numeric_dtype(isi) or not len(isi):
        return False
    if {"tanggal", "tgl", "date", "waktu", "jam", "time", "timestamp", "datetime"} & set(kata):
        return True
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        contoh = isi.head(200).astype(str)
        # Angka biasa seperti "2024" tidak dihitung sebagai tanggal
        return bool((contoh.str.contains("[-/:]") & pd.to_datetime(contoh, errors="coerce", format="mixed", dayfirst=True).notna()).mean() > 0.8)

def _periksa(nama):
    """Mencari perintah yang benar-benar bisa membaca berkas ini, lalu meringkas kolomnya."""
    import json, pandas as pd
    akhiran = nama.rsplit(".", 1)[-1].lower()
    if akhiran in ("xlsx", "xlsm", "xls"):
        lembar = pd.read_excel(nama, sheet_name=None)
        semua = list(lembar)
        pilih = next((k for k in semua if not lembar[k].empty), semua[0])
        tambahan = "" if pilih == semua[0] else f", sheet_name={json.dumps(pilih, ensure_ascii=False)}"
        cara = [f"data = pd.read_excel({json.dumps(nama, ensure_ascii=False)}{tambahan})"]
    else:
        cara = _cara_json(nama) if akhiran in ("json", "jsonl") else _cara_csv(nama)
    for urutan, satu in enumerate(cara):
        ruang = {"pd": pd, "json": json}
        try:
            exec(satu, ruang)
            break
        except Exception:
            if urutan == len(cara) - 1:
                raise
    data = ruang["data"]
    if data.empty:
        raise ValueError("kosong")
    kolom = []
    for urutan, nama_kolom in enumerate(data.columns):
        nilai = data.iloc[:, urutan]
        isi = nilai.dropna()
        try:
            hitung = isi.value_counts()
        except TypeError:
            hitung = pd.Series(dtype=int)
        unik = len(hitung)
        api = pd.api.types
        kata = "".join(h if h.isalnum() else " " for h in str(nama_kolom).lower()).split()
        if not isinstance(nama_kolom, (str, int)) or not unik or _tanggal(kata, isi):
            jenis, unik = "lain", 0
        elif api.is_bool_dtype(nilai):
            jenis = "kategori"
        elif api.is_numeric_dtype(nilai):
            nomor = {"unnamed", "id", "no", "nomor", "nomer", "index", "urut"} & set(kata)
            jenis = "lain" if nomor and unik == len(isi) else "angka"
        else:
            teks = isi.astype(str)
            if unik <= 20 and unik <= max(2, len(isi) / 2):
                jenis = "kategori"
            else:
                jenis = "teks" if teks.head(500).str.split().str.len().mean() >= 3 else "lain"
        kolom.append({
            "nama": str(nama_kolom),
            "kode": json.dumps(nama_kolom, ensure_ascii=False),
            "jenis": jenis,
            "unik": unik,
            "kosong": int(nilai.isna().sum()),
            "minimum": int(hitung.min()) if unik else 0,
            "campur": api.infer_dtype(isi).startswith("mixed"),
            "nilai": sorted(hitung.index.astype(str)) if 0 < unik <= 20 else [],
        })
    impor = "import json\\n\\nimport pandas as pd" if "json.load" in satu else "import pandas as pd"
    return json.dumps({"baca": impor + "\\n\\n" + satu, "baris": len(data), "kolom": kolom})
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

/** Pustaka dari sel sebelumnya. Sel yang hanya memanggil data.plot() tidak mengimpor pandas lagi. */
const pernah = new Set();

async function muatPustaka(py, kode) {
  const daftar = py.globals.get("_siapkan")(kode).toJs();
  daftar.forEach((n) => pernah.add(n));
  const nama = new Set(pernah);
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
    // Pustaka yang memang tidak tersedia tidak dicari lagi di sel berikutnya
    kurang.filter((n) => !ada(n)).forEach((n) => pernah.delete(n));
  }
  // Membuka data dari alamat web, misalnya pd.read_csv("https://...") atau sns.load_dataset("tips")
  if (/https?:\/\/|load_dataset|fetch_/.test(kode)) {
    await py.loadPackage("pyodide-http", { messageCallback: () => {}, errorCallback: () => {} });
    py.runPython("import pyodide_http; pyodide_http.patch_all()");
  }
}

/** Perintah notebook seperti !pip dan %matplotlib bukan Python. Barisnya dikosongkan supaya nomor baris tetap. */
const tanpaPerintah = (kode) => kode.replace(/^[ \t]*[!%].*$/gm, "");

let antrean = Promise.resolve();
addEventListener("message", ({ data }) => {
  antrean = antrean.then(() => (data.siapkan ? sambungkan() : data.periksa ? periksa(data) : kerjakan(data)));
});

/** Menyiapkan Python tanpa menjalankan kode, untuk tombol Connect. */
async function sambungkan() {
  let berhasil = true;
  try {
    mesin ??= siapkanMesin();
    await mesin;
  } catch (salah) {
    mesin = undefined;
    berhasil = false;
    console.error(salah);
  }
  postMessage({ jenis: "siap", berhasil });
}

/** Membaca nama dan jenis kolom sebuah berkas, supaya kode di panel Tambah fungsi sesuai isinya. */
async function periksa({ periksa: nama, berkas }) {
  let isi = null;
  let galat = "unduh";
  senyap = true;
  try {
    mesin ??= siapkanMesin();
    const py = await mesin;
    for (const satu of berkas) py.FS.writeFile(`${FOLDER}/${satu.nama}`, satu.isi);
    await muatPustaka(py, `import pandas\n${/\.xls[xm]?$/i.test(nama) ? "# read_excel" : ""}${/\.xls$/i.test(nama) ? ' .xls"' : ""}`);
    galat = "isi";
    isi = py.globals.get("_periksa")(nama);
  } catch (salah) {
    if (galat === "unduh") mesin = undefined;
    console.warn(salah);
  }
  senyap = false;
  postMessage({ jenis: "profil", nama, isi, galat: isi ? null : galat });
}

/** `buku` menentukan variabel milik siapa yang dipakai; `baru` mengosongkannya lebih dulu. */
async function kerjakan({ kode, berkas, nama, buku, baru }) {
  tulisan = "";
  jumlah = 0;
  jumlahTampilan = 0;
  let galat = null;
  let petunjuk = null;
  let mulai;
  try {
    mesin ??= siapkanMesin();
    const py = await mesin;
    for (const satu of berkas) py.FS.writeFile(`${FOLDER}/${satu.nama}`, satu.isi);
    const bersih = tanpaPerintah(kode);
    await muatPustaka(py, bersih);
    if (baru) py.globals.get("_baru")(buku);
    py.globals.get("_atur_pustaka")(baru);
    kirim({ jenis: "tahap", tahap: "jalan" });
    mulai = performance.now();
    const salah = py.globals.get("_jalankan")(bersih, nama, buku);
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
