(function () {
  const KUA_API_ENDPOINT = "https://script.google.com/macros/s/AKfycbzvzadvwLyR5Txv9ieUkompN6z0x60hMYZ9Lv7YIM2NZGw4YuZ4AgOMKJyHw6_YaIET/exec";
  const KUA_WA_ADMIN = "6281272092954";
  const KUA_ADMIN_PASSCODE = "KUA-ADMIN-2026";
  const SESSION_KEY = "kua_pwa_admin_unlocked_v1";
  const KEMENAG_LOGO_URL = "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhqHppcBvGzu7qcqZf8sZ2flO0rmO91qnDBAtADqHmC1oeVSnRG4Bu1ZbTIkqtH-beSO9U0bUEGtnsZyKzF84PY1_FHqDKTpInuGUr_vR7DisKgj5CXSewCxfdpxHC0X6ds9xwF5EXznsBzW4HP4jDoryD3oQx0eqgj903xNy-uOGx6eaq65uAT1sghjYsd/s320/Logo%20Kemen.png";
  const MAX_FILE_BYTES = 3 * 1024 * 1024;
  const ACCEPTED_MIME = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

  const BASE_DOCS = {
    "Pendaftaran Nikah": ["Surat pengantar nikah dari desa/kelurahan setempat (model N1–N4)", "Fotokopi KTP Elektronik dan KK calon pengantin", "Fotokopi Akta Kelahiran atau ijazah/dokumen pendukung", "Pasfoto calon pengantin latar biru", "Bukti pendaftaran SIMKAH (jika ada)"],
    "Rekomendasi Nikah": ["Surat pengantar nikah desa/kelurahan domisili", "Fotokopi KTP Elektronik dan KK pemohon", "Data KUA tujuan dan rencana tanggal akad"],
    "Taukil Wali": ["Identitas wali nikah dan penerima taukil", "Data lengkap calon pengantin wanita & pria", "Alasan/keterangan taukil wali"],
    "Pencatatan Rujuk": ["Kutipan Akta Nikah / Buku Nikah terdahulu", "Akta cerai atau putusan berkekuatan hukum tetap", "Fotokopi KTP Elektronik dan KK suami istri"],
    "Duplikat / Buku Pengganti": ["Surat kehilangan kepolisian / buku rusak", "Fotokopi KTP Elektronik dan KK pemohon", "Data pendukung peristiwa nikah"]
  };

  const UPLOAD_SLOTS = {
    "Pendaftaran Nikah": [{ key: "n1_n4", label: "Surat Pengantar (N1–N4)" }, { key: "ktp_kk", label: "KTP & KK Catin" }, { key: "akta", label: "Akta Kelahiran / Identitas" }, { key: "foto", label: "Pasfoto / Bukti SIMKAH" }],
    "Rekomendasi Nikah": [{ key: "pengantar", label: "Surat Pengantar" }, { key: "ktp_kk", label: "KTP & KK Pemohon" }, { key: "tujuan", label: "Data KUA Tujuan" }],
    "Taukil Wali": [{ key: "wali", label: "Identitas Wali & Wakil" }, { key: "catin", label: "Data Catin" }, { key: "ket", label: "Keterangan Taukil" }],
    "Pencatatan Rujuk": [{ key: "akta_nikah", label: "Kutipan Akta Nikah" }, { key: "akta_cerai", label: "Akta Cerai / Putusan" }, { key: "ktp_kk", label: "KTP & KK Pasangan" }],
    "Duplikat / Buku Pengganti": [{ key: "ket_hilang", label: "Surat Kehilangan / Buku Rusak" }, { key: "ktp_kk", label: "KTP & KK Pemohon" }, { key: "peristiwa", label: "Data Peristiwa Nikah" }]
  };

  const COND_SLOTS = {
    luarWilayah: { key: "rekom", label: "Surat Rekomendasi KUA Asal" },
    dudaJanda: { key: "cerai_wafat", label: "Akta Cerai / Kematian" },
    usiaKhusus: { key: "izin_disp", label: "Izin Orang Tua / Dispensasi" },
    tniPolri: { key: "izin_tni", label: "Surat Izin Kesatuan" },
    wna: { key: "wna_doc", label: "Paspor / Dokumen WNA" }
  };

  const $ = (id) => document.getElementById(id);
  const filesMap = new Map();

  function esc(s) {
    return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  // Admin lock
  function setUnlocked(ok) {
    $("lockBox").hidden = ok;
    $("appShell").hidden = !ok;
    $("btnLockAdmin").hidden = !ok;
    if (ok) {
      sessionStorage.setItem(SESSION_KEY, "1");
      $("lockErr").classList.remove("is-visible");
    } else {
      sessionStorage.removeItem(SESSION_KEY);
      $("passInput").value = "";
    }
  }

  $("lockForm").addEventListener("submit", (e) => {
    e.preventDefault();
    if ($("passInput").value === KUA_ADMIN_PASSCODE) setUnlocked(true);
    else $("lockErr").classList.add("is-visible");
  });
  $("btnLockAdmin").addEventListener("click", () => setUnlocked(false));
  setUnlocked(sessionStorage.getItem(SESSION_KEY) === "1");

  // Tabs
  const tabDefs = [
    ["tabChecklist", "panelChecklist"],
    ["tabBimwin", "panelBimwin"],
    ["tabTaukil", "panelTaukil"]
  ];
  tabDefs.forEach(([tId, pId]) => {
    $(tId).addEventListener("click", () => {
      tabDefs.forEach(([id, panel]) => {
        $(id).classList.toggle("is-active", id === tId);
        $(panel).hidden = panel !== pId;
      });
    });
  });

  function getConditions() {
    const out = [];
    if ($("condLuarWilayah").checked) out.push({ id: "luarWilayah", label: "Luar Wilayah", text: "Surat Rekomendasi Nikah dari KUA asal" });
    if ($("condDudaJanda").checked) out.push({ id: "dudaJanda", label: "Duda / Janda", text: "Akta Cerai atau Akta Kematian pasangan" });
    if ($("condUsiaKhusus").checked) out.push({ id: "usiaKhusus", label: "Usia Khusus", text: "Izin orang tua/wali atau dispensasi pengadilan" });
    if ($("condTniPolri").checked) out.push({ id: "tniPolri", label: "TNI / Polri", text: "Surat izin kawin kesatuan" });
    if ($("condWna").checked) out.push({ id: "wna", label: "WNA", text: "Paspor & dokumen keterangan nikah WNA" });
    return out;
  }

  function activeSlots() {
    const svc = $("serviceType").value;
    const base = (UPLOAD_SLOTS[svc] || []).map((s) => ({ ...s, cond: false }));
    const cond = getConditions().map((c) => COND_SLOTS[c.id]).filter(Boolean).map((s) => ({ ...s, cond: true }));
    return [...base, ...cond];
  }

  function renderChecklist() {
    const svc = $("serviceType").value;
    const conds = getConditions();
    $("checklistHeading").textContent = `Daftar Berkas — ${svc}`;
    $("docList").innerHTML = [
      ...(BASE_DOCS[svc] || []).map((d) => `<li><span>•</span><span>${esc(d)}</span></li>`),
      ...conds.map((c) => `<li><span class="tag">${esc(c.label)}</span><span>${esc(c.text)}</span></li>`)
    ].join("");

    $("uploadHeading").textContent = `Unggah Berkas — ${svc}`;
    const slots = activeSlots();
    let count = 0;
    $("uploadSlots").innerHTML = slots.map((s) => {
      const saved = filesMap.get(s.key);
      let status = "";
      if (saved && saved.error) status = `<div class="file-err">${esc(saved.error)}</div>`;
      else if (saved && saved.file) { count += 1; status = `<div class="file-ok">Terpilih: ${esc(saved.file.name)}</div>`; }
      return `<div class="slot"><div class="slot-top"><span>${esc(s.label)}</span>${s.cond ? '<span class="tag">Kondisi Khusus</span>' : ""}</div><input type="file" data-key="${s.key}" data-label="${esc(s.label)}" accept=".jpg,.jpeg,.png,.webp,.pdf" />${status}</div>`;
    }).join("");

    $("uploadCounter").textContent = `${count} berkas dipilih • Maks. 3 MB/file • Auto 1 PDF`;
    $("uploadSlots").querySelectorAll("input[type=file]").forEach((inp) => {
      inp.addEventListener("change", (e) => {
        const key = e.target.dataset.key, label = e.target.dataset.label;
        const file = e.target.files && e.target.files[0];
        if (!file) { filesMap.delete(key); renderChecklist(); return; }
        const okExt = /\.(jpe?g|png|webp|pdf)$/i.test(file.name);
        if (!(ACCEPTED_MIME.includes(file.type) || okExt)) filesMap.set(key, { label, error: "Format tidak didukung." });
        else if (file.size > MAX_FILE_BYTES) filesMap.set(key, { label, error: "Melebihi 3 MB." });
        else filesMap.set(key, { label, file, error: null });
        renderChecklist();
      });
    });
  }

  ["serviceType", "condLuarWilayah", "condDudaJanda", "condUsiaKhusus", "condTniPolri", "condWna"].forEach((id) => {
    $(id).addEventListener("change", renderChecklist);
  });

  function uint8ToBase64(bytes) {
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }

  async function mergeToPdf(items, applicant) {
    if (!items.length) return [];
    const { PDFDocument } = window.PDFLib;
    const pdf = await PDFDocument.create();
    for (const item of items) {
      const buf = await item.file.arrayBuffer();
      const ext = (item.file.name.split(".").pop() || "").toLowerCase();
      if (ext === "pdf") {
        const src = await PDFDocument.load(buf);
        (await pdf.copyPages(src, src.getPageIndices())).forEach((p) => pdf.addPage(p));
      } else if (ext === "png") {
        const img = await pdf.embedPng(buf);
        pdf.addPage([img.width, img.height]).drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
      } else if (ext === "webp") {
        const bmp = await createImageBitmap(item.file);
        const c = document.createElement("canvas");
        c.width = bmp.width; c.height = bmp.height;
        c.getContext("2d").drawImage(bmp, 0, 0);
        const blob = await new Promise((r) => c.toBlob(r, "image/png"));
        const img = await pdf.embedPng(await blob.arrayBuffer());
        pdf.addPage([img.width, img.height]).drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
      } else {
        const img = await pdf.embedJpg(buf);
        pdf.addPage([img.width, img.height]).drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
      }
    }
    const bytes = await pdf.save();
    const safe = (applicant || "Pemohon").replace(/[^a-zA-Z0-9_-]+/g, "_").slice(0, 30) || "Pemohon";
    return [{ slotKey: "berkas_gabungan", fileName: `Berkas_Gabungan_${safe}.pdf`, mimeType: "application/pdf", base64Data: uint8ToBase64(bytes) }];
  }

  async function postApi(payload) {
    const resp = await fetch(KUA_API_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return resp.json();
  }

  function waLink(text) {
    return `https://wa.me/${KUA_WA_ADMIN}?text=${encodeURIComponent(text)}`;
  }

  $("btnSaveChecklist").addEventListener("click", async () => {
    const svc = $("serviceType").value;
    const applicant = $("applicantName").value.trim() || "Pemohon Mandiri";
    const items = activeSlots().map((s) => filesMap.get(s.key)).filter((x) => x && x.file && !x.error);
    $("btnSaveChecklist").disabled = true;
    try {
      const files = await mergeToPdf(items, applicant);
      const res = await postApi({
        type: "CEK_BERKAS",
        adminPass: KUA_ADMIN_PASSCODE,
        applicant,
        phone: $("applicantPhone").value.trim(),
        service: svc,
        targetDate: $("targetDate").value || "-",
        conditions: getConditions().map((c) => c.label),
        files,
        submittedAt: new Date().toISOString()
      });
      const code = res.code || "BRK-2026";
      const msg = `Assalamu'alaikum Admin KUA, cek berkas (${code}): ${applicant} - ${svc}`;
      $("checklistReceipt").innerHTML = `<strong>Tercatat (${esc(code)})</strong> • ${items.length} berkas digabung 1 PDF. <a class="btn btn-wa" href="${waLink(msg)}" target="_blank" rel="noopener">Kirim WA</a>`;
      $("checklistReceipt").classList.add("is-visible");
    } catch (err) {
      $("checklistReceipt").innerHTML = `<strong>Gagal:</strong> ${esc(err.message)}`;
      $("checklistReceipt").classList.add("is-visible");
    } finally {
      $("btnSaveChecklist").disabled = false;
    }
  });

  $("btnPrintChecklist").addEventListener("click", () => {
    const svc = $("serviceType").value;
    const rows = [
      ...(BASE_DOCS[svc] || []).map((d, i) => `<tr><td>${i + 1}</td><td>&#9744;</td><td>${esc(d)}</td><td>Wajib</td></tr>`),
      ...getConditions().map((c, i) => `<tr><td>${i + 101}</td><td>&#9744;</td><td>${esc(c.text)}</td><td>${esc(c.label)}</td></tr>`)
    ].join("");
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(`<!DOCTYPE html><html><head><title>Checklist</title><style>body{font-family:"Times New Roman",serif;margin:14mm;}table{width:100%;border-collapse:collapse;}th,td{border:1px solid #000;padding:6px;}</style></head><body><h2 style="text-align:center;">CHECKLIST BERKAS — ${esc(svc)}</h2><p>Pemohon: ${esc($("applicantName").value || "-")} | WA: ${esc($("applicantPhone").value || "-")}</p><table><thead><tr><th>No</th><th>Cek</th><th>Dokumen</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table><script>window.print();<\/script></body></html>`);
    w.document.close();
  });

  $("btnCopyChecklist").addEventListener("click", async () => {
    const svc = $("serviceType").value;
    const txt = (BASE_DOCS[svc] || []).map((d) => `- ${d}`).join("\n");
    await navigator.clipboard.writeText(txt);
    $("btnCopyChecklist").textContent = "Tersalin";
    setTimeout(() => { $("btnCopyChecklist").textContent = "Salin Daftar Berkas"; }, 1500);
  });

  $("bimwinForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const groom = $("groomName").value.trim(), bride = $("brideName").value.trim();
    const res = await postApi({
      type: "BIMWIN",
      adminPass: KUA_ADMIN_PASSCODE,
      groom,
      bride,
      phone: $("bimwinPhone").value.trim(),
      email: $("bimwinEmail").value.trim(),
      akadDate: $("akadDate").value,
      mode: $("bimwinMode").value,
      note: $("bimwinNote").value.trim(),
      submittedAt: new Date().toISOString()
    });
    const code = res.code || "BMW-2026";
    $("bimwinReceipt").innerHTML = `<strong>Bimwin Terdaftar (${esc(code)})</strong>: ${esc(groom)} &amp; ${esc(bride)}`;
    $("bimwinReceipt").classList.add("is-visible");
    $("bimwinForm").reset();
  });

  function buildTaukilHtml(forWord) {
    const v = (id) => esc($(id).value.trim());
    const kop = forWord
      ? `<table width="100%" cellspacing="0" cellpadding="0" border="0" style="border-bottom:3pt double #000;margin-bottom:10pt;"><tr><td width="86"><img src="${KEMENAG_LOGO_URL}" width="74" height="74" /></td><td align="center" style="padding-right:34pt;font-family:'Times New Roman',serif;"><strong>KEMENTERIAN AGAMA REPUBLIK INDONESIA</strong><br><strong>KANTOR KEMENTERIAN AGAMA KABUPATEN LAMPUNG SELATAN</strong><br><strong>KANTOR URUSAN AGAMA KECAMATAN KALIANDA</strong><br><small>Jalan Raya Kedaton No. 15-A Desa Kedaton Kec. Kalianda Kode Pos 35513</small></td></tr></table>`
      : `<table class="kop"><tr><td style="width:88px;"><img src="${KEMENAG_LOGO_URL}" style="width:78px;height:78px;object-fit:contain;" /></td><td style="text-align:center;padding-right:44px;"><strong>KEMENTERIAN AGAMA REPUBLIK INDONESIA</strong><br><strong>KANTOR KEMENTERIAN AGAMA KABUPATEN LAMPUNG SELATAN</strong><br><strong>KANTOR URUSAN AGAMA KECAMATAN KALIANDA</strong><br><small>Jalan Raya Kedaton No. 15-A Desa Kedaton Kec. Kalianda Kode Pos 35513</small></td></tr></table>`;
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>IQRAR TAUKIL WALI</title><style>@page{size:A4 portrait;margin:10mm 14mm;}body{font-family:"Times New Roman",serif;font-size:11pt;line-height:1.28;margin:10mm 14mm;}.kop{width:100%;border-collapse:collapse;border-bottom:3px double #000;margin-bottom:9px;}table.d{width:100%;border-collapse:collapse;margin:4px 0 6px 12px;}table.ttd,table.saksi{width:100%;border-collapse:collapse;margin-top:8px;page-break-inside:avoid;}table.saksi th,table.saksi td{border:1px solid #000;padding:5px;width:50%;vertical-align:top;}</style></head><body>${kop}<h3 style="text-align:center;text-decoration:underline;">IQRAR TAUKIL WALI</h3><table class="d"><tr><td style="width:35%;">Nama Wali</td><td>: <strong>${v("twWaliNama")}</strong></td></tr><tr><td>Bin</td><td>: ${v("twWaliBin")}</td></tr><tr><td>NIK</td><td>: ${v("twWaliNik")}</td></tr><tr><td>TTL</td><td>: ${v("twWaliTtl")}</td></tr><tr><td>Pekerjaan</td><td>: ${v("twWaliKerja")}</td></tr><tr><td>Alamat</td><td>: ${v("twWaliAlamat")}</td></tr><tr><td>Hubungan Wali</td><td>: ${v("twWaliHub")}</td></tr></table><p>Berwakil wali kepada <strong>${v("twWakil")}</strong> untuk menikahkan CPW <strong>${v("twCpwNama")}</strong> (NIK: ${v("twCpwNik")}) dengan CPP <strong>${v("twCppNama")}</strong> (NIK: ${v("twCppNik")}).</p><table class="ttd"><tr><td style="text-align:center;">Mengetahui<br>Kepala KUA Kec. Kalianda<br><br><br><u><strong>${v("twKepalaNama")}</strong></u><br>NIP. ${v("twKepalaNip")}</td><td style="text-align:center;">${v("twTglSurat")}<br>Yang beriqrar<br><br><br><br><u><strong>${v("twWaliNama")}</strong></u></td></tr></table><table class="saksi"><tr><th colspan="2">SAKSI – SAKSI</th></tr><tr><td><strong>Saksi I</strong><br>Nama: ${v("twS1Nama")}<br>Umur: ${v("twS1Umur")}<br>Alamat: ${v("twS1Alamat")}</td><td><strong>Saksi II</strong><br>Nama: ${v("twS2Nama")}<br>Umur: ${v("twS2Umur")}<br>Alamat: ${v("twS2Alamat")}</td></tr></table></body></html>`;
  }

  $("taukilForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(buildTaukilHtml(false));
    w.document.close();
  });

  $("btnDownloadDoc").addEventListener("click", () => {
    const blob = new Blob(["\ufeff" + buildTaukilHtml(true)], { type: "application/msword;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "IQRAR_TAUKIL_WALI.doc";
    a.click();
  });

  $("btnSendTaukilWa").addEventListener("click", () => {
    window.open(waLink(`Pengajuan Taukil Wali: ${$("twWaliNama").value} untuk CPW ${$("twCpwNama").value}`), "_blank", "noopener");
  });

  // PWA install & SW
  let promptEvt = null;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    promptEvt = e;
    $("btnInstall").hidden = false;
  });
  $("btnInstall").addEventListener("click", async () => {
    if (!promptEvt) return;
    promptEvt.prompt();
    await promptEvt.userChoice;
    promptEvt = null;
    $("btnInstall").hidden = true;
  });
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
  }

  renderChecklist();
})();
