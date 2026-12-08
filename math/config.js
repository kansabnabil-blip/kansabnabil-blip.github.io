/* =====================================================================
   SITE SETTINGS — the only file you need to edit.
   While the 3 connection values below are empty, the site runs in
   DEMO mode (sample files, any password works for the admin login).
   ===================================================================== */
window.SITE_CONFIG = {
  // --- Connection (see backend/SETUP.md) ---------------------------
  supabaseUrl: "https://sfwcxakoafxyfurxerpd.supabase.co",
  supabaseAnonKey: "sb_publishable_mY0my4h1Lrs_gxjxtMS-oQ_i2lWLc0b", // publishable key: safe to be public
  workerUrl: "",        // e.g. "https://nabil-math-files.yourname.workers.dev"
  maxUploadMB: 50,      // keep the same as MAX_UPLOAD_MB in the Worker
  storageQuotaGB: 10,   // Cloudflare R2 free storage, used for the gauge in the admin panel

  // --- About you ----------------------------------------------------
  owner: {
    name: "كنساب محمد نبيل",
    shortName: "نبيل كنساب",
    tagline: "مكتبة رياضيات التعليم الثانوي",
    avatar: "../assets/logo/nk-mark.svg",
    bio: [
      "طالب في الإعلام الآلي بالمدرسة الوطنية العليا للإعلام الآلي (ESI) بالجزائر العاصمة.",
      "أنشأت هذه المكتبة لأجمع فيها ملخصات الدروس، سلاسل التمارين، الفروض والاختبارات ومواضيع البكالوريا في مكان واحد منظّم — مجاناً لكل تلاميذ الثانوي."
    ],
    // Leave a value empty ("") to hide it from the contact section.
    contacts: {
      email: "",
      phone: "",
      facebook: "",
      instagram: "",
      telegram: ""
    }
  },

  // --- Levels and branches of the Algerian lycée --------------------
  levels: {
    "1": { name: "السنة الأولى ثانوي", short: "1 ثانوي",
           branches: ["جذع مشترك علوم وتكنولوجيا", "جذع مشترك آداب"] },
    "2": { name: "السنة الثانية ثانوي", short: "2 ثانوي",
           branches: ["علوم تجريبية", "رياضيات", "تقني رياضي", "تسيير واقتصاد", "آداب وفلسفة", "لغات أجنبية"] },
    "3": { name: "السنة الثالثة ثانوي", short: "3 ثانوي", bac: true,
           branches: ["علوم تجريبية", "رياضيات", "تقني رياضي", "تسيير واقتصاد", "آداب وفلسفة", "لغات أجنبية"] }
  },

  // --- Kinds of documents (keys must match the database) ------------
  types: {
    summary: { name: "ملخص درس",       plural: "ملخصات",       sym: "∑", color: "#0f766e" },
    series:  { name: "سلسلة تمارين",    plural: "تمارين",        sym: "✎", color: "#2563eb" },
    test:    { name: "فرض محروس",       plural: "فروض",          sym: "△", color: "#7c3aed" },
    exam:    { name: "اختبار فصلي",     plural: "اختبارات",      sym: "∫", color: "#e8603c" },
    bac:     { name: "موضوع بكالوريا",  plural: "بكالوريا",      sym: "★", color: "#c9972b" }
  }
};
