// English output guard for the supported locales. Keep accented Latin names,
// symbols and emoji. Check individual sentences so mixed replies are caught.
const NON_LATIN = /(?=\p{L})\P{Script=Latin}/u;
const INDONESIAN = new Set(`
  anda kamu aku saya kami kita dia mereka kalian yang dengan untuk dari tidak adalah
  dalam bisa akan juga sering sedang ketika saat perlu merasa lebih sudah belum jangan
  sangat pada atau ini itu ada seperti menjadi tentang mungkin pilihan langkah kecil
  hari coba tetap terima kasih semangat perasaanmu dirimu tenang saja sebagai teman
  dapat menemukan nyaman setelah kembali meski satu semua termasuk waktu sebelum
  selalu orang lain karena jika sesuatu bagaimana namun tanpa melihat baik
  hubungan penting pertama kemudian setiap mulai melakukan hal memang cukup
  sekarang mengapa perhatikan mengambil hanya
  kepada ke apa siapa ingin hidup membuat agar memahami terlalu tetapi
  perasaan hatimu sendiri dengarkan lupa perlahan bersama
  dan di oleh serta bahwa meskipun bukan maka
  kepribadian sifat cara diri dunia temanmu hasil batin sikap sambil sesekali
  hubunganmu langkahmu lihat pahami pelajari cinta
  seseorang seringkali sebuah baiknya baru halnya begitu
  lahir bintang merupakan saatnya
  tersebut melalui kecocokan menurut selama
  pentingnya itulah berhasil masih bagian
  ikuti edisi lengkap pengguna bila layanan pihak ketiga rumah kartu dua
  sekitar menit ikut jenis tipe kepribadianmu tanah udara pasal respons
  percakapan tujuan bersikap orangnya ubah cobalah tarik napas
  beristirahat istirahat pelan baiklah besok bahagia pilihanmu
`.trim().split(/\s+/u));
const DISTINCTIVE = /\b(?:kamu|kalian|dirimu|perasaanmu|tidak|jangan|semangat|mungkin|adalah|terimakasih|perhatikan|dengarkan|hatimu|kepribadian|kepribadianmu|cobalah|terkadang|sebaiknya|percayalah|selamat|operasional)\b/iu;

export function hasForeignText(text) {
  const normalized = text.normalize("NFKC");
  if (NON_LATIN.test(normalized)) return true;
  return normalized.split(/[.!?\n]+/u).some((line) => {
    if (DISTINCTIVE.test(line)) return true;
    const words = (line.match(/\p{L}+/gu) ?? [])
      .filter((word) => !["Dan", "Yang", "Ada", "Dia"].includes(word))
      .map((word) => word.toLowerCase());
    // Common Indonesian verb affixes provide a second signal for short passages.
    const markers = words.filter((word) =>
      INDONESIAN.has(word) || /^(?:meng|meny|memper|ber|ter|diper|di|pe)\p{L}{3,}(?:kan|nya|an)$/u.test(word)
    );
    return new Set(markers).size >= 2;
  });
}

// Use exact words rather than rewriting suffixes in unrelated words or links.
const US_SPELLINGS = new Map(Object.entries({
  honour: "honor", honours: "honors", honoured: "honored", honouring: "honoring",
  recognise: "recognize", recognises: "recognizes", recognised: "recognized",
  recognising: "recognizing", unrecognised: "unrecognized",
  behaviour: "behavior", behaviours: "behaviors", behavioural: "behavioral",
  favour: "favor", favours: "favors", favoured: "favored", favourite: "favorite",
  colour: "color", colours: "colors", centre: "center", centred: "centered",
  realise: "realize", realised: "realized", realising: "realizing",
  organise: "organize", organised: "organized", organising: "organizing",
  apologise: "apologize", apologised: "apologized", apologising: "apologizing",
  prioritise: "prioritize", prioritising: "prioritizing", prioritised: "prioritized",
  judgement: "judgment", fulfilment: "fulfillment", defence: "defense",
  travelling: "traveling", cancelled: "canceled", counselling: "counseling",
}));

export function normalizeAmericanSpelling(text) {
  return text.replace(/https?:\/\/\S+|\S+@\S+|\b[a-z]+\b/gi, word => {
    const replacement = US_SPELLINGS.get(word.toLowerCase());
    if (!replacement) return word;
    if (word === word.toUpperCase()) return replacement.toUpperCase();
    if (/^[A-Z][a-z]+$/.test(word)) return replacement[0].toUpperCase() + replacement.slice(1);
    return word === word.toLowerCase() ? replacement : word;
  });
}
