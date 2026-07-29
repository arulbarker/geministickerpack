
(function() {
'use strict';

// ============ AUTH CONFIG ============
// Backend = Apps Script web-app deployed at:
//   https://script.google.com/macros/s/AKfycbyptORJH9l8AxlcVEQyobBewKCOUq19GGYHbBKyF4Sjh9ra6gA75I_rxAxw8UlrQlWA/exec
// If routing through Cloudflare proxy/satpam, swap BACKEND_URL to the Cloudflare URL
// and remove the APP_SECRET line (Cloudflare adds the secret server-side).
const BACKEND_URL = 'https://script.google.com/macros/s/AKfycbyptORJH9l8AxlcVEQyobBewKCOUq19GGYHbBKyF4Sjh9ra6gA75I_rxAxw8UlrQlWA/exec';
const APP_SECRET = '32143253463463567'; // Script Property name on backend: STICKER-PACK
const LS_SESSION_KEY = 'stickerpack_session_v1';
const LS_DEVICE_TOKEN_KEY = 'stickerpack_device_token_v1';

// ============ STATE ============
const state = {
    currentLang: 'id',
    auth: null,                     // { email, nama } | null
    uploadedImageData: null,        // { base64, mimeType }
    selectedTemplate: 'custom-pack',
    selectedExpressions: [],        // preset template IDs, max 10
    selectedVariant: 'default',     // sub-theme within current preset pack
    customSlots: [],                // [{ expression, text }], max 10
    customGlobalVibe: 'auto',
    selectedRatio: '1:1',
    generatedImages: [],            // [{ url, filename, exprId, exprLabel } | null]
    isGenerating: false,
};

// ============ I18N ============
const i18n = {
    id: {
        app_title: 'StickerPack Studio',
        app_subtitle: 'Bikin sticker pack-mu sendiri',
        login_title: 'Masuk ke StickerPack',
        login_subtitle: 'Pakai email yang sama dengan saat beli di Lynk.id',
        login_email_label: 'Email',
        login_email_ph: 'nama@email.com',
        login_submit: 'Masuk',
        login_loading: 'Memverifikasi...',
        login_help: 'Belum punya akses?',
        login_lynkid_cta: 'Beli di Lynk.id',
        login_logout: 'Keluar',
        login_logout_confirm: 'Logout dari akun ini?',
        login_session_invalid: 'Sesi tidak valid. Silakan login ulang.',
        login_other_device: 'Akun ini sedang login di perangkat lain. Login ulang akan menggantikan perangkat sebelumnya.',
        login_welcome: 'Selamat datang, {nama}!',
        err_login_email_invalid: 'Format email tidak valid',
        err_login_network: 'Koneksi gagal. Periksa internet kamu dan coba lagi.',
        step1_title: 'Upload Foto Wajah',
        step1_hint: 'Foto close-up wajah \u2014 terang & jelas',
        step1_cta: 'Klik untuk upload foto',
        step1_remove: 'Hapus Foto',
        step2_title: 'Pilih Template',
        step3_title_preset: 'Pilih Ekspresi',
        step3_title_custom: 'Bikin Ekspresi Kamu',
        step3_hint_preset: 'Tap ekspresi yang ingin di-generate (max 10)',
        step3_hint_custom: 'Tambah hingga 10 ekspresi custom kamu',
        step3_counter_suffix: '/10',
        variant_label: 'Variasi Tema',
        custom_vibe_label: 'Pilih Vibe',
        custom_vibe_auto: 'Auto (AI pilih)',
        custom_vibe_cream: 'Cream',
        custom_vibe_meme: 'Meme',
        custom_vibe_pastel: 'Pastel',
        custom_vibe_pink: 'Pink Romantis',
        custom_vibe_pro: 'Profesional',
        custom_vibe_funny: 'Lucu Comic',
        custom_vibe_islami: 'Islami Elegan',
        custom_vibe_holiday: 'Holiday Festive',
        custom_vibe_school: 'Anak Sekolah',
        custom_vibe_foodie: 'Foodie Warm',
        custom_vibe_dark: 'Dark Neon',
        custom_vibe_retro: 'Retro Vintage',
        custom_expression_label: 'Ekspresi',
        custom_expression_ph: 'Misal: lagi ngakak sambil pukul meja',
        custom_text_label: 'Tulisan (opsional)',
        custom_text_ph: 'Auto kalau dikosongkan',
        custom_add_slot: '+ Tambah Ekspresi',
        custom_delete_slot: 'Hapus',
        step4_title: 'Aspect Ratio',
        generate_btn: 'Generate Sticker Pack',
        generating: 'Generating {n} stickers...',
        select_all: 'Pilih Semua',
        clear: 'Reset',
        results_title: 'Hasil Sticker Pack',
        download_all: 'Download Semua',
        download: 'Download',
        preview: 'Preview',
        retry_card: 'Coba Lagi',
        empty_title: 'Sticker pack akan muncul di sini',
        empty_hint: 'Upload foto + pilih ekspresi, lalu klik Generate',
        err_no_face: 'Silakan upload foto wajah dulu',
        err_no_expr: 'Silakan pilih atau tambah minimal 1 ekspresi',
        err_quota: 'Akun ini sudah mencapai batas, coba lagi nanti',
        err_generation: 'Gagal generate sticker, mencoba lagi...',
        err_all_failed: 'Semua sticker gagal di-generate. Coba foto lain atau ekspresi yang lebih sederhana.',
        err_filesize: 'Foto terlalu besar (max 10MB)',
        err_format: 'Format foto tidak didukung',
        err_safety: 'Sticker dilewati karena policy konten',
        switch_reset_info: 'Pilihan ekspresi di-reset',
        confirm_switch_template: 'Reset pilihan ekspresi karena ganti template?',
        template_custom_pack: 'Custom Pack',
        template_expression_pack: 'Expression',
        template_mood_pack: 'Mood',
        template_reaction_pack: 'Reaction',
        template_pacar_pack: 'Untuk Pacar',
        template_anak_pack: 'Untuk Anak',
        template_professional_pack: 'Profesional',
        template_lucu_pack: 'Lucu',
        template_islami_pack: 'Islami',
        template_hari_besar_pack: 'Hari Besar',
        template_sekolah_pack: 'Sekolah',
        template_foodie_pack: 'Foodie',
    },
    en: {
        app_title: 'StickerPack Studio',
        app_subtitle: 'Create your own sticker pack',
        login_title: 'Sign In to StickerPack',
        login_subtitle: 'Use the same email you used at Lynk.id',
        login_email_label: 'Email',
        login_email_ph: 'name@email.com',
        login_submit: 'Sign In',
        login_loading: 'Verifying...',
        login_help: 'No access yet?',
        login_lynkid_cta: 'Buy at Lynk.id',
        login_logout: 'Logout',
        login_logout_confirm: 'Logout from this account?',
        login_session_invalid: 'Session invalid. Please sign in again.',
        login_other_device: 'This account is signed in on another device. Signing in here will replace the previous one.',
        login_welcome: 'Welcome, {nama}!',
        err_login_email_invalid: 'Invalid email format',
        err_login_network: 'Connection failed. Check your internet and try again.',
        step1_title: 'Upload Face Photo',
        step1_hint: 'Close-up face photo \u2014 bright & clear',
        step1_cta: 'Click to upload photo',
        step1_remove: 'Remove Photo',
        step2_title: 'Pick a Template',
        step3_title_preset: 'Pick Expressions',
        step3_title_custom: 'Make Your Expressions',
        step3_hint_preset: 'Tap expressions to generate (max 10)',
        step3_hint_custom: 'Add up to 10 custom expressions',
        step3_counter_suffix: '/10',
        variant_label: 'Theme Variant',
        custom_vibe_label: 'Pick a Vibe',
        custom_vibe_auto: 'Auto (AI picks)',
        custom_vibe_cream: 'Cream',
        custom_vibe_meme: 'Meme',
        custom_vibe_pastel: 'Pastel',
        custom_vibe_pink: 'Pink Romantic',
        custom_vibe_pro: 'Professional',
        custom_vibe_funny: 'Funny Comic',
        custom_vibe_islami: 'Islamic Elegant',
        custom_vibe_holiday: 'Holiday Festive',
        custom_vibe_school: 'Student Life',
        custom_vibe_foodie: 'Foodie Warm',
        custom_vibe_dark: 'Dark Neon',
        custom_vibe_retro: 'Retro Vintage',
        custom_expression_label: 'Expression',
        custom_expression_ph: 'e.g. laughing while banging the table',
        custom_text_label: 'Sticker text (optional)',
        custom_text_ph: 'Auto-generate if empty',
        custom_add_slot: '+ Add Expression',
        custom_delete_slot: 'Delete',
        step4_title: 'Aspect Ratio',
        generate_btn: 'Generate Sticker Pack',
        generating: 'Generating {n} stickers...',
        select_all: 'Select All',
        clear: 'Reset',
        results_title: 'Sticker Pack Results',
        download_all: 'Download All',
        download: 'Download',
        preview: 'Preview',
        retry_card: 'Retry',
        empty_title: 'Your sticker pack will appear here',
        empty_hint: 'Upload photo + pick expressions, then click Generate',
        err_no_face: 'Please upload a face photo first',
        err_no_expr: 'Please pick or add at least 1 expression',
        err_quota: 'This account hit the limit, try again later',
        err_generation: 'Sticker generation failed, retrying...',
        err_all_failed: 'All stickers failed. Try a different photo or simpler expressions.',
        err_filesize: 'Photo is too large (max 10MB)',
        err_format: 'Photo format not supported',
        err_safety: 'Sticker skipped due to content policy',
        switch_reset_info: 'Expression selection reset',
        confirm_switch_template: 'Reset expression selection because of template change?',
        template_custom_pack: 'Custom Pack',
        template_expression_pack: 'Expression',
        template_mood_pack: 'Mood',
        template_reaction_pack: 'Reaction',
        template_pacar_pack: 'For Partner',
        template_anak_pack: 'For Kids',
        template_professional_pack: 'Professional',
        template_lucu_pack: 'Funny SEA',
        template_islami_pack: 'Islamic',
        template_hari_besar_pack: 'Holidays',
        template_sekolah_pack: 'School',
        template_foodie_pack: 'Foodie',
    },
    ms: {
        app_title: 'StickerPack Studio',
        app_subtitle: 'Cipta sticker pack sendiri',
        login_title: 'Log Masuk ke StickerPack',
        login_subtitle: 'Guna email yang sama dengan semasa beli di Lynk.id',
        login_email_label: 'Emel',
        login_email_ph: 'nama@email.com',
        login_submit: 'Log Masuk',
        login_loading: 'Mengesahkan...',
        login_help: 'Belum ada akses?',
        login_lynkid_cta: 'Beli di Lynk.id',
        login_logout: 'Log Keluar',
        login_logout_confirm: 'Log keluar dari akaun ini?',
        login_session_invalid: 'Sesi tidak sah. Sila log masuk semula.',
        login_other_device: 'Akaun ini sedang aktif di peranti lain. Log masuk di sini akan menggantikan peranti sebelumnya.',
        login_welcome: 'Selamat datang, {nama}!',
        err_login_email_invalid: 'Format emel tidak sah',
        err_login_network: 'Sambungan gagal. Semak internet dan cuba lagi.',
        step1_title: 'Muat Naik Foto Wajah',
        step1_hint: 'Foto close-up wajah \u2014 terang & jelas',
        step1_cta: 'Klik untuk muat naik foto',
        step1_remove: 'Padam Foto',
        step2_title: 'Pilih Template',
        step3_title_preset: 'Pilih Ekspresi',
        step3_title_custom: 'Cipta Ekspresi Anda',
        step3_hint_preset: 'Tap ekspresi untuk di-generate (max 10)',
        step3_hint_custom: 'Tambah sehingga 10 ekspresi custom',
        step3_counter_suffix: '/10',
        variant_label: 'Variasi Tema',
        custom_vibe_label: 'Pilih Vibe',
        custom_vibe_auto: 'Auto (AI pilih)',
        custom_vibe_cream: 'Cream',
        custom_vibe_meme: 'Meme',
        custom_vibe_pastel: 'Pastel',
        custom_vibe_pink: 'Pink Romantik',
        custom_vibe_pro: 'Profesional',
        custom_vibe_funny: 'Lucu Komik',
        custom_vibe_islami: 'Islami Elegan',
        custom_vibe_holiday: 'Holiday Meriah',
        custom_vibe_school: 'Pelajar',
        custom_vibe_foodie: 'Foodie Hangat',
        custom_vibe_dark: 'Dark Neon',
        custom_vibe_retro: 'Retro Vintage',
        custom_expression_label: 'Ekspresi',
        custom_expression_ph: 'Contoh: ketawa sambil pukul meja',
        custom_text_label: 'Tulisan sticker (opsyenal)',
        custom_text_ph: 'Auto kalau kosong',
        custom_add_slot: '+ Tambah Ekspresi',
        custom_delete_slot: 'Padam',
        step4_title: 'Aspect Ratio',
        generate_btn: 'Generate Sticker Pack',
        generating: 'Generating {n} stickers...',
        select_all: 'Pilih Semua',
        clear: 'Reset',
        results_title: 'Hasil Sticker Pack',
        download_all: 'Muat Turun Semua',
        download: 'Muat Turun',
        preview: 'Preview',
        retry_card: 'Cuba Lagi',
        empty_title: 'Sticker pack anda akan muncul di sini',
        empty_hint: 'Muat naik foto + pilih ekspresi, kemudian klik Generate',
        err_no_face: 'Sila muat naik foto wajah dahulu',
        err_no_expr: 'Sila pilih atau tambah sekurangnya 1 ekspresi',
        err_quota: 'Akaun ini sudah mencapai had, cuba lagi nanti',
        err_generation: 'Sticker gagal di-generate, mencuba semula...',
        err_all_failed: 'Semua sticker gagal. Cuba foto lain atau ekspresi lebih ringkas.',
        err_filesize: 'Foto terlalu besar (max 10MB)',
        err_format: 'Format foto tidak disokong',
        err_safety: 'Sticker dilangkau kerana polisi kandungan',
        switch_reset_info: 'Pilihan ekspresi telah direset',
        confirm_switch_template: 'Reset pilihan ekspresi kerana tukar template?',
        template_custom_pack: 'Custom Pack',
        template_expression_pack: 'Expression',
        template_mood_pack: 'Mood',
        template_reaction_pack: 'Reaction',
        template_pacar_pack: 'Untuk Kekasih',
        template_anak_pack: 'Untuk Anak',
        template_professional_pack: 'Profesional',
        template_lucu_pack: 'Lucu SEA',
        template_islami_pack: 'Islamik',
        template_hari_besar_pack: 'Perayaan',
        template_sekolah_pack: 'Sekolah',
        template_foodie_pack: 'Foodie',
    }
};

function t(key, vars) {
    let str = (i18n[state.currentLang] && i18n[state.currentLang][key]) || key;
    if (vars) {
        for (const k in vars) str = str.replace(`{${k}}`, vars[k]);
    }
    return str;
}

function applyLanguage(lang) {
    if (!i18n[lang]) return;
    state.currentLang = lang;
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (i18n[lang][key] !== undefined) el.textContent = i18n[lang][key];
    });
    document.querySelectorAll('[data-i18n-ph]').forEach(el => {
        const key = el.getAttribute('data-i18n-ph');
        if (i18n[lang][key] !== undefined) el.setAttribute('placeholder', i18n[lang][key]);
    });
    document.querySelectorAll('#lang-switcher .lang-pill').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.lang === lang);
    });
    // Re-render template grid + expression area (filled in later tasks)
    if (typeof renderTemplateGrid === 'function') renderTemplateGrid();
    if (typeof renderExpressionsSection === 'function') renderExpressionsSection();
}

// ============ TEMPLATE META (always loaded) ============
const TEMPLATE_META = [
    { id: 'custom-pack',       icon: 'fa-wand-magic-sparkles', gradient: 'linear-gradient(135deg,#6366F1 0%,#A855F7 100%)', isHero: true,  isCustom: true },
    { id: 'expression-pack',   icon: 'fa-face-smile',          gradient: 'linear-gradient(135deg,#FEF3C7 0%,#FDE68A 100%)', textDark: true },
    { id: 'mood-pack',         icon: 'fa-heart-pulse',         gradient: 'linear-gradient(135deg,#FCE7F3 0%,#FBCFE8 100%)', textDark: true },
    { id: 'reaction-pack',     icon: 'fa-bolt',                gradient: 'linear-gradient(135deg,#FEF08A 0%,#FCD34D 100%)', textDark: true },
    { id: 'pacar-pack',        icon: 'fa-heart',               gradient: 'linear-gradient(135deg,#FBCFE8 0%,#F9A8D4 100%)', textDark: true },
    { id: 'anak-pack',         icon: 'fa-baby',                gradient: 'linear-gradient(135deg,#DBEAFE 0%,#BFDBFE 100%)', textDark: true },
    { id: 'professional-pack', icon: 'fa-briefcase',           gradient: 'linear-gradient(135deg,#E0E7FF 0%,#C7D2FE 100%)', textDark: true },
    { id: 'lucu-pack',         icon: 'fa-face-laugh-beam',     gradient: 'linear-gradient(135deg,#FDE68A 0%,#FBBF24 100%)', textDark: true },
    { id: 'islami-pack',       icon: 'fa-mosque',              gradient: 'linear-gradient(135deg,#D1FAE5 0%,#A7F3D0 100%)', textDark: true },
    { id: 'hari-besar-pack',   icon: 'fa-gift',                gradient: 'linear-gradient(135deg,#FECACA 0%,#FBA74D 100%)', textDark: true },
    { id: 'sekolah-pack',      icon: 'fa-graduation-cap',      gradient: 'linear-gradient(135deg,#E0F2FE 0%,#BAE6FD 100%)', textDark: true },
    { id: 'foodie-pack',       icon: 'fa-utensils',            gradient: 'linear-gradient(135deg,#FED7AA 0%,#FDBA74 100%)', textDark: true },
];

// ============ TEMPLATE PRESETS ============
const templatePresets = {
    'expression-pack': {
        vibe: 'cream',
        presets: {
            'tertawa':       { label_id:'Tertawa',       label_en:'Laughing',         label_ms:'Ketawa',           icon:'fa-face-laugh-squint',  text_id:'haha wow!',       text_en:'haha wow!',     text_ms:'haha wow!',        prompt:'big joyful laughing expression with mouth wide open showing teeth, eyes squinted with joy, head tilted slightly back', doodle:'star sparkles, motion lines around the head' },
            'senyum':        { label_id:'Senyum',        label_en:'Smiling',          label_ms:'Senyum',           icon:'fa-face-smile',         text_id:'duh lucu!',       text_en:'so cute!',      text_ms:'comel lah!',       prompt:'sweet amused warm smile, eyes soft and crinkled with happiness, friendly approachable look', doodle:'tiny hearts and small star sparkles' },
            'bingung':       { label_id:'Bingung',       label_en:'Confused',         label_ms:'Keliru',           icon:'fa-face-meh',           text_id:'hmm?',            text_en:'hmm?',          text_ms:'hmm?',             prompt:'confused puzzled expression, eyebrows slightly raised and asymmetric, lips pursed to one side, head tilted', doodle:'question mark and squiggly thinking lines above the head' },
            'kaget':         { label_id:'Kaget',         label_en:'Surprised',        label_ms:'Terkejut',         icon:'fa-face-surprise',      text_id:'loh??',           text_en:'huh??',         text_ms:'eh??',             prompt:'genuinely surprised expression, eyes wide open shocked, mouth slightly agape, eyebrows raised high', doodle:'exclamation marks and shock lines bursting out from the head' },
            'berpikir':      { label_id:'Berpikir',      label_en:'Thinking',         label_ms:'Berfikir',         icon:'fa-face-rolling-eyes',  text_id:'eh iya ya?',      text_en:'oh really?',    text_ms:'betul ke?',        prompt:'thoughtful contemplating expression with finger or hand near chin, eyes looking up slightly, lips closed gently', doodle:'lightbulb idea icon and small thinking dots above the head' },
            'percaya-diri':  { label_id:'Percaya Diri',  label_en:'Confident',        label_ms:'Yakin Diri',       icon:'fa-face-grin-stars',    text_id:'mantap!',         text_en:'nailed it!',    text_ms:'terbaik!',         prompt:'confident self-assured expression with a smug satisfied smile, head held high, eyes focused and proud', doodle:'thumbs up and star burst, sparkle accents' },
            'cool-kacamata': { label_id:'Cool Kacamata', label_en:'Cool Shades',      label_ms:'Cool Cermin Mata', icon:'fa-glasses',            text_id:'keren banget!',   text_en:'so cool!',      text_ms:'hebat sangat!',    prompt:'cool stylish expression wearing black sunglasses, slight smirk, head tilted with attitude', doodle:'fire emoji and sunglasses sparkle reflection' },
            'gemas':         { label_id:'Gemas',         label_en:'Adoring',          label_ms:'Comel',            icon:'fa-face-grin-hearts',   text_id:'gemes!',          text_en:'so adorable!',  text_ms:'comel!',           prompt:'adoring squee expression with hands near cheeks or mouth, eyes sparkling with affection, soft excited smile', doodle:'heart bubbles, pink hearts of varying sizes around the face' },
            'sedih':         { label_id:'Sedih',         label_en:'Sad',              label_ms:'Sedih',            icon:'fa-face-sad-tear',      text_id:'sedih banget...', text_en:'so sad...',     text_ms:'sedih sangat...',  prompt:'sad melancholic expression with downturned mouth, eyes glistening as if about to tear up, head slightly bowed', doodle:'tiny tear drop and small rain cloud above the head' },
            'tidur':         { label_id:'Tidur',         label_en:'Sleeping',         label_ms:'Tidur',            icon:'fa-moon',               text_id:'selamat malam',   text_en:'good night',    text_ms:'selamat malam',    prompt:'peaceful sleeping expression with closed eyes, gentle relaxed smile, head tilted to side as if napping', doodle:'Zzz floating up from the head, small moon and sparkle stars' },
            'makan':         { label_id:'Makan',         label_en:'Eating',           label_ms:'Makan',            icon:'fa-utensils',           text_id:'nyam nyam',       text_en:'yum yum',       text_ms:'nyum nyum',        prompt:'eating expression with cheeks slightly puffed, mouth chewing happily, satisfied content look', doodle:'food crumbs and small fork-spoon icons' },
            'marah':         { label_id:'Marah',         label_en:'Angry',            label_ms:'Marah',            icon:'fa-face-angry',         text_id:'kesel!',          text_en:'annoyed!',      text_ms:'geram!',           prompt:'frustrated expression, eyebrows furrowed downward, lips tight in mild scowl, slight head tilt with intensity', doodle:'cartoon steam puffs and frustration vein lines on temple' },
            'kiss':          { label_id:'Kiss',          label_en:'Kiss',             label_ms:'Kiss',             icon:'fa-heart',              text_id:'sayang kamu!',    text_en:'love you!',     text_ms:'sayang kamu!',     prompt:'blowing a kiss with lips puckered forward and eyes gentle, hand near mouth as if sending kiss', doodle:'pink hearts floating from mouth, small lipstick mark icon' },
            'bersin':        { label_id:'Bersin',        label_en:'Sneezing',         label_ms:'Bersin',           icon:'fa-tissue',             text_id:'hachoo!',         text_en:'achoo!',        text_ms:'hachi!',           prompt:'sneezing expression with eyes squinted shut, mouth open in mid-sneeze, head tilted back slightly', doodle:'small splash droplets and tissue icon' },
            'minta-maaf':    { label_id:'Minta Maaf',    label_en:'Apologetic',       label_ms:'Maaf',             icon:'fa-hands-praying',      text_id:'maaf ya...',      text_en:'so sorry...',   text_ms:'maaf ye...',       prompt:'apologetic regretful expression with hands clasped together near face, eyes pleading and soft, slight head bow', doodle:'small sweat drop and apologetic question mark' },
            'semangat':      { label_id:'Semangat',      label_en:'Hyped',            label_ms:'Semangat',         icon:'fa-fire',               text_id:'semangat!',       text_en:"let's go!",     text_ms:'semangat!',        prompt:'excited motivated expression with mouth open in cheer, eyes bright, fist pumped or hand raised in hype', doodle:'flame burst and motion energy lines' }
        }
    },
    'mood-pack': {
        vibe: 'pastel',
        presets: {
            'happy':         { label_id:'Bahagia',       label_en:'Happy',          label_ms:'Bahagia',         icon:'fa-sun',                  text_id:'lagi happy',      text_en:'feeling good',     text_ms:'rasa bahagia',     prompt:'serene happy expression with soft smile, eyes warm and content, peaceful glow',                                                                                  doodle:'sun rays and gentle sparkles' },
            'calm':          { label_id:'Tenang',        label_en:'Calm',           label_ms:'Tenang',          icon:'fa-leaf',                 text_id:'tarik napas',     text_en:'deep breath',      text_ms:'tarik nafas',      prompt:'calm peaceful expression with eyes softly closed or half-closed, relaxed mouth, gentle posture',                                                                  doodle:'leaf and gentle wind swirl lines' },
            'excited':       { label_id:'Excited',       label_en:'Excited',        label_ms:'Teruja',          icon:'fa-bolt',                 text_id:'gas terus',       text_en:"let's gooo",       text_ms:'jom lah',          prompt:'energetic excited expression with bright wide eyes, open smile, leaning forward with anticipation',                                                               doodle:'lightning bolts and energy bursts' },
            'chill':         { label_id:'Santuy',        label_en:'Chill',          label_ms:'Santai',          icon:'fa-mug-hot',              text_id:'santuy aja',      text_en:'just vibing',      text_ms:'santai je',        prompt:'relaxed chill expression with subtle smile, eyes half-lidded, leaning back slightly cool and casual',                                                             doodle:'coffee cup steam swirls and music notes' },
            'melancholy':    { label_id:'Melankolis',    label_en:'Melancholy',     label_ms:'Melankolik',      icon:'fa-cloud',                text_id:'lagi mikir',      text_en:'lost in thought',  text_ms:'sedang fikir',     prompt:'wistful melancholic expression with eyes looking away into distance, soft mouth, contemplative mood',                                                             doodle:'small rain cloud and floating dust particles' },
            'hopeful':       { label_id:'Berharap',      label_en:'Hopeful',        label_ms:'Berharap',        icon:'fa-star',                 text_id:'lihat ke atas',   text_en:'looking up',       text_ms:'pandang ke atas',  prompt:'hopeful optimistic expression looking upward with bright eyes, slight smile of anticipation, chin up',                                                            doodle:'rising stars and gentle light beams' },
            'grateful':      { label_id:'Bersyukur',     label_en:'Grateful',       label_ms:'Bersyukur',       icon:'fa-hand-holding-heart',   text_id:'alhamdulillah',   text_en:'so blessed',       text_ms:'alhamdulillah',    prompt:'grateful thankful expression with hands near heart, soft warm smile, eyes closed or gentle, peaceful gratitude',                                                  doodle:'small flowers and warm heart pulse' },
            'peaceful':      { label_id:'Damai',         label_en:'Peaceful',       label_ms:'Damai',           icon:'fa-dove',                 text_id:'mode zen',        text_en:'zen mode',         text_ms:'mode zen',         prompt:'tranquil peaceful expression with eyes gently closed in meditation, calm relaxed face, balanced posture',                                                         doodle:'lotus petals and soft glow circles' },
            'nostalgic':     { label_id:'Nostalgia',     label_en:'Nostalgic',      label_ms:'Nostalgia',       icon:'fa-camera-retro',         text_id:'inget dulu',      text_en:'remember when',    text_ms:'ingat dulu',       prompt:'nostalgic wistful expression with soft gaze into distance, gentle smile of memory, head slightly tilted',                                                         doodle:'old polaroid photos and dust sparkles' },
            'empowered':     { label_id:'Berdaya',       label_en:'Empowered',      label_ms:'Berdaya',         icon:'fa-crown',                text_id:'bisa lah',        text_en:'I got this',       text_ms:'boleh lah',        prompt:'empowered confident expression with strong direct gaze, slight smirk, fist raised or hand on hip',                                                                doodle:'crown silhouette and power burst rays' },
            'focused':       { label_id:'Fokus',         label_en:'Focused',        label_ms:'Fokus',           icon:'fa-bullseye',             text_id:'lagi fokus',      text_en:'in the zone',      text_ms:'sedang fokus',     prompt:'deeply focused expression with sharp determined gaze, slightly furrowed brow, lips pressed in concentration, head slightly forward',                              doodle:'concentric target rings and converging arrows' },
            'inspired':      { label_id:'Terinspirasi',  label_en:'Inspired',       label_ms:'Terinspirasi',    icon:'fa-lightbulb',            text_id:'dapet ide',       text_en:'feeling inspired', text_ms:'dapat ilham',      prompt:'inspired creative expression with bright eyes lit up by an idea, parted lips of wonder, head tilted upward with realization',                                     doodle:'glowing lightbulb and gentle radiant lines' },
            'tired':         { label_id:'Capek',         label_en:'Tired',          label_ms:'Penat',           icon:'fa-battery-quarter',      text_id:'lemes...',        text_en:'drained',          text_ms:'lemah...',         prompt:'exhausted weary expression with droopy eyelids, slight pout, head propped or leaning on hand, soft sigh quality',                                                 doodle:'small wilted leaves and gentle sigh wave lines' },
            'accomplished':  { label_id:'Berhasil',      label_en:'Accomplished',   label_ms:'Berjaya',         icon:'fa-circle-check',         text_id:'akhirnya',        text_en:'did the thing',    text_ms:'akhirnya',         prompt:'satisfied accomplished expression with proud smile, relaxed shoulders, eyes content with finished work, head held confidently',                                   doodle:'checkmark and gentle confetti drift' },
            'adventurous':   { label_id:'Petualang',     label_en:'Adventurous',    label_ms:'Pengembara',      icon:'fa-mountain-sun',         text_id:'jelajah',         text_en:'exploring',        text_ms:'mengembara',       prompt:'adventurous curious expression with wide-eyed wonder, slight smile of discovery, head turned as if exploring something new',                                       doodle:'compass icon and small mountain silhouette' },
            'contemplative': { label_id:'Merenung',      label_en:'Contemplative',  label_ms:'Merenung',        icon:'fa-feather',              text_id:'mikir dalem',     text_en:'deep thoughts',    text_ms:'fikir dalam',      prompt:'contemplative reflective expression with soft introspective gaze downward, fingers near chin, lips slightly parted in thought',                                    doodle:'floating feather and gentle ripple lines' }
        }
    },
    'reaction-pack': {
        vibe: 'meme',
        presets: {
            'shock':       { label_id:'Shock',        label_en:'Shock',        label_ms:'Terkejut Sangat', icon:'fa-face-surprise',         text_id:'OMG!!',     text_en:'OMG!!',      text_ms:'OMG!!',       prompt:'extremely shocked expression with mouth gaping open, eyes wide as saucers, head pulled back in disbelief',                       doodle:'big exclamation marks and shock lines bursting' },
            'cry':         { label_id:'Nangis',       label_en:'Cry',          label_ms:'Menangis',        icon:'fa-droplet',               text_id:'WAAAH',     text_en:'WAAAH',      text_ms:'WAAAH',       prompt:'dramatic crying expression with mouth open wide wailing, tears streaming from squinted eyes, head tilted back',                  doodle:'cartoon tear waterfall and dramatic emphasis lines' },
            'lmao':        { label_id:'LMAO',         label_en:'LMAO',         label_ms:'LMAO',            icon:'fa-face-grin-tears',       text_id:'NGAKAK',    text_en:'LMAOO',      text_ms:'KETAWA',      prompt:'hysterical laughing expression with mouth wide open showing teeth, eyes squeezed shut with tears, head thrown back',              doodle:'laughing lines and tears of joy radiating outward' },
            'wat':         { label_id:'Wat?',         label_en:'Wat?',         label_ms:'Apa?',            icon:'fa-circle-question',       text_id:'HAH??',     text_en:'WAT?',       text_ms:'APA??',       prompt:'extremely confused expression with eyebrows scrunched together asymmetrically, mouth in skeptical pursed line, head tilted',     doodle:'big question marks and squiggle confusion lines' },
            'rage':        { label_id:'Rage',         label_en:'Rage',         label_ms:'Marah Sangat',    icon:'fa-fire-flame-curved',     text_id:'GEMES!',    text_en:'FFS!',       text_ms:'BENGANG!',    prompt:'intensely frustrated expression with strong scowl, teeth bared, eyebrows pulled down sharply, intense glare',                    doodle:'fire flames bursting and frustration burst marks' },
            'bruh':        { label_id:'Bruh',         label_en:'Bruh',         label_ms:'Bruh',            icon:'fa-hand-back-fist',        text_id:'BRUH',      text_en:'BRUH',       text_ms:'BRUH',        prompt:'facepalm expression with hand covering forehead in disappointment, head slightly bowed, exasperated look',                       doodle:'sigh wave lines and tired energy droplets' },
            'yas':         { label_id:'Yas Queen',    label_en:'Yas Queen',    label_ms:'Yas Queen',       icon:'fa-crown',                 text_id:'YAS QUEEN', text_en:'YAS QUEEN',  text_ms:'YAS QUEEN',   prompt:'fierce confident excited expression with sassy smile, eyebrow raised, head tilted with attitude, snap-fingers vibe',             doodle:'crown emoji and fabulous sparkles' },
            'bored':       { label_id:'Bosen',        label_en:'Bored',        label_ms:'Bosan',           icon:'fa-bed',                   text_id:'zzz...',    text_en:'zzz...',     text_ms:'zzz...',      prompt:'extremely bored deadpan expression with half-closed eyes, flat unimpressed mouth, head propped lazily on hand',                   doodle:'small Zzz floating and dust falling' },
            'nope':        { label_id:'Nope',         label_en:'Nope',         label_ms:'Tak Nak',         icon:'fa-ghost',                 text_id:'NOPE NOPE', text_en:'NOPE NOPE',  text_ms:'TAK NAK',     prompt:'spooked uneasy expression with mouth pulled back in nervous grimace, eyes wide and worried, hand near mouth',                    doodle:'sweat droplets and trembling lines' },
            'gasp':        { label_id:'Gasp',         label_en:'Gasp',         label_ms:'Tergamam',        icon:'fa-comment',               text_id:'GASP!',     text_en:'GASP!',      text_ms:'GASP!',       prompt:'dramatic gasp expression with hand over mouth in shock, eyes wide with surprise, head pulled back theatrically',                  doodle:'sparkle stars of revelation and dramatic emphasis lines' },
            'vibing':      { label_id:'Vibing',       label_en:'Vibing',       label_ms:'Vibing',          icon:'fa-music',                 text_id:'VIBES',     text_en:'VIBES',      text_ms:'VIBES',       prompt:'cool vibing expression with subtle nod, eyes half-lidded with chill confidence, slight head bob to imaginary music',              doodle:'music notes and bouncing waveform lines' },
            'dead':        { label_id:'Mati',         label_en:'Dead',         label_ms:'Mati',            icon:'fa-skull',                 text_id:'MATEKK',    text_en:'IM DEAD',    text_ms:'MATILAH',     prompt:'dramatic laughing-to-death expression, head thrown back wildly, mouth wide open in roaring laugh, hands waving as if cant breathe', doodle:'cartoon X-eyes and floating soul wisp' },
            'mind-blown':  { label_id:'Mind Blown',   label_en:'Mind Blown',   label_ms:'Mind Blown',      icon:'fa-explosion',             text_id:'MIND BLOWN',text_en:'MIND BLOWN', text_ms:'MIND BLOWN',  prompt:'mind-blown expression with hands on either side of head, eyes wide in amazement, mouth open in shock at revelation',              doodle:'explosion burst and small mushroom cloud' },
            'sus':         { label_id:'Sus',          label_en:'Sus',          label_ms:'Sus',             icon:'fa-eye',                   text_id:'SUS',       text_en:'SUS',        text_ms:'SUS',         prompt:'suspicious side-eye expression with eyes glancing sideways, eyebrow raised skeptically, lips in tight skeptical line',            doodle:'magnifying glass and side-eye emphasis arrow' },
            'lfg':         { label_id:'LFG',          label_en:'LFG',          label_ms:'LFG',             icon:'fa-rocket',                text_id:'LFGGG',     text_en:'LFGGG',      text_ms:'LFGGG',       prompt:'hyped excitement expression with both fists pumped up, mouth wide in cheering yell, eyes blazing with hype energy',                doodle:'rocket trails and explosive star burst' },
            'meh':         { label_id:'Meh',          label_en:'Meh',          label_ms:'Meh',             icon:'fa-face-meh-blank',        text_id:'MEH',       text_en:'MEH',        text_ms:'MEH',         prompt:'dismissive unimpressed expression with shoulders shrugged, palms turned upward, flat lips, eyes deadpan',                          doodle:'shrug emoji style arrows and dust puffs' }
        }
    },
    'pacar-pack': {
        vibe: 'romantic',
        presets: {
            'flying-kiss':  { label_id:'Flying Kiss',      label_en:'Flying Kiss',     label_ms:'Cium Terbang',     icon:'fa-heart',              text_id:'muach!',              text_en:'muah!',             text_ms:'muah!',                prompt:'sweet romantic flying kiss expression with lips puckered, hand near mouth blowing a kiss outward, soft loving eyes',                                doodle:'pink hearts floating from mouth and lipstick mark' },
            'love-eyes':    { label_id:'Love Eyes',        label_en:'Love Eyes',       label_ms:'Mata Berbunga',    icon:'fa-heart-circle-bolt',  text_id:'cintaku <3',          text_en:'my love <3',        text_ms:'sayangku <3',          prompt:'lovestruck expression with hearts in eyes, dreamy smile, slight head tilt with adoration, soft blush on cheeks',                                   doodle:'big floating hearts around the head and sparkle dust' },
            'kangen':       { label_id:'Kangen',           label_en:'Miss You',        label_ms:'Rindu',            icon:'fa-heart-pulse',        text_id:'kangen kamu',         text_en:'miss you',          text_ms:'rindu awak',           prompt:'longing missing expression with soft wistful eyes looking into distance, hand near heart, gentle melancholic smile',                              doodle:'broken heart with reconnect line and small thought bubble heart' },
            'good-night':   { label_id:'Selamat Tidur',    label_en:'Good Night',      label_ms:'Selamat Malam',    icon:'fa-moon',               text_id:'selamat tidur sayang',text_en:'good night love',   text_ms:'selamat malam sayang', prompt:'sleepy peaceful expression with eyes gently closed, soft smile, hands folded near cheek as if about to sleep',                                     doodle:'crescent moon and small floating Zzz with hearts' },
            'good-morning': { label_id:'Selamat Pagi',     label_en:'Good Morning',    label_ms:'Selamat Pagi',     icon:'fa-sun',                text_id:'pagi sayang',         text_en:'morning love',      text_ms:'pagi sayang',          prompt:'fresh morning expression with bright cheerful smile, eyes warm and welcoming, slight stretching gesture, glow of new day',                         doodle:'sun rays and small coffee cup with heart steam' },
            'mikirin':      { label_id:'Mikirin Kamu',     label_en:'Thinking of You', label_ms:'Teringat Awak',    icon:'fa-cloud',              text_id:'lagi mikirin kamu',   text_en:'thinking of you',   text_ms:'teringat awak',        prompt:'thoughtful loving expression with soft gaze upward, finger on chin, gentle smile of fondness, head slightly tilted',                              doodle:'thought cloud bubble with heart inside' },
            'peluk':        { label_id:'Peluk',            label_en:'Hug',             label_ms:'Peluk',            icon:'fa-hand-holding-heart', text_id:'peluk!',              text_en:'hug!',              text_ms:'peluk!',               prompt:'warm hugging gesture with arms wrapped around self as if sending a hug, eyes closed contentedly, soft loving smile',                              doodle:'arms-circle hug motion lines and warm heart glow' },
            'cute-pout':    { label_id:'Pout Lucu',        label_en:'Cute Pout',       label_ms:'Manyung Comel',    icon:'fa-face-meh',           text_id:'ihhh kamu',           text_en:'ugh you',           text_ms:'ishh awak',            prompt:'cute playful pout expression with lips pursed in mock upset, cheeks slightly puffed, eyes looking up with playful charm',                          doodle:'small puffy cloud and tiny crossed-arms gesture lines' },
            'malu':         { label_id:'Malu',             label_en:'Shy Blush',       label_ms:'Malu',             icon:'fa-face-flushed',       text_id:'duuh malu',           text_en:'so shy',            text_ms:'malu lah',             prompt:'shy blushing expression with rosy cheeks, hand partially covering smile, eyes glancing down or away with bashful charm',                           doodle:'small blush marks and tiny floating sakura petals' },
            'wink':         { label_id:'Wink',             label_en:'Wink',            label_ms:'Wink',             icon:'fa-face-grin-wink',     text_id:'wink wink',           text_en:'wink wink',         text_ms:'wink wink',            prompt:'flirty playful wink with one eye closed, charming half-smile, slight head tilt with confident charm',                                              doodle:'small star at the wink eye and heart sparkle' },
            'cheering':     { label_id:'Semangatin',       label_en:'Cheering',        label_ms:'Sokong',           icon:'fa-flag',               text_id:'kamu hebat sayang!',  text_en:'you got this love!',text_ms:'awak boleh sayang!',   prompt:'enthusiastic cheering expression with arms raised, bright smile of encouragement, eyes shining with support and pride',                            doodle:'small flag waving and heart-shaped pom-poms' },
            'maafin':       { label_id:'Maafin Yaa',       label_en:'Sorry Cute',      label_ms:'Maaflah',          icon:'fa-hands-praying',      text_id:'maafin yaa',          text_en:'sorry pls',         text_ms:'maaflah ye',           prompt:'cute apologetic expression with hands clasped together in pleading prayer pose, sad puppy eyes looking up, tiny pout',                              doodle:'small heart-shaped tear and tiny prayer hands sparkle' },
            'dadah':        { label_id:'Dadah',            label_en:'Wave Bye',        label_ms:'Bye-bye',          icon:'fa-hand',               text_id:'daah sayang',         text_en:'bye love',          text_ms:'bye sayang',           prompt:'sweet waving goodbye gesture with hand raised mid-wave, gentle longing smile, eyes warm with see-you-soon affection',                              doodle:'small wave motion lines and tiny heart trail' },
            'sendiri':      { label_id:'Sendirian',        label_en:'Lonely',          label_ms:'Bersendirian',     icon:'fa-cloud-rain',         text_id:'sendirian nih',       text_en:'so lonely',         text_ms:'sorang je',            prompt:'lonely melancholic expression with soft pout, hugging knees or arms, eyes looking down with longing, slight slump posture',                         doodle:'small rain cloud and lonely heart with single tear' },
            'ketemu':       { label_id:'Ketemu Yuk',       label_en:'Meet Up',         label_ms:'Jom Jumpa',        icon:'fa-calendar',           text_id:'ketemu yuk!',         text_en:'meet up?',          text_ms:'jom jumpa!',           prompt:'excited anticipatory expression with hopeful smile, hands clasped together near chest, eyes bright with excitement to see partner',                doodle:'small calendar with heart and tiny clock spinning fast' },
            'love-finger':  { label_id:'Love Finger',      label_en:'Finger Heart',    label_ms:'Jari Hati',        icon:'fa-heart',              text_id:'love you',            text_en:'love you',          text_ms:'love you',             prompt:'kpop-style finger heart gesture with thumb and index finger forming small heart shape near face, sweet smile, eyes loving and warm',               doodle:'tiny heart at finger gesture and floating sparkle hearts' }
        }
    },
    'anak-pack': {
        vibe: 'kids',
        presets: {
            'menangis':   { label_id:'Menangis',    label_en:'Crying',      label_ms:'Menangis',       icon:'fa-face-sad-tear',     text_id:'menangis :(',  text_en:'crying :(',  text_ms:'menangis :(',  prompt:'crying expression with tears welling up in big eyes, mouth in sad pout, slight head down',                                                doodle:'tiny tear drops below the eyes' },
            'hehehe':     { label_id:'Hehehe',      label_en:'Giggle',      label_ms:'Hehe',           icon:'fa-face-laugh',        text_id:'hehehe!',      text_en:'hehehe!',    text_ms:'hehehe!',      prompt:'playful giggling expression with bright eyes squinted in laugh, mouth open in cheerful giggle, head tilted with joy',                       doodle:'tiny stars and giggle motion lines' },
            'ngantuk':    { label_id:'Ngantuk',     label_en:'Sleepy',      label_ms:'Mengantuk',      icon:'fa-moon',              text_id:'ngantuk...',   text_en:'sleepy...',  text_ms:'mengantuk...', prompt:'sleepy drowsy expression with droopy half-closed eyes, slight pout, hand near cheek as if rubbing eye',                                       doodle:'small Zzz floating up' },
            'terkejut':   { label_id:'Terkejut',    label_en:'Surprised',   label_ms:'Terkejut',       icon:'fa-face-surprise',     text_id:'terkejut!',    text_en:'surprised!', text_ms:'terkejut!',    prompt:'wide-eyed surprised expression with mouth in cute O shape, eyebrows raised, innocent shock',                                                doodle:'tiny exclamation marks around the head' },
            'bingung':    { label_id:'Bingung',     label_en:'Confused',    label_ms:'Keliru',         icon:'fa-face-meh',          text_id:'bingung?',     text_en:'confused?',  text_ms:'keliru?',      prompt:'confused puzzled expression with one finger near lip, eyes looking sideways, mouth slightly pursed',                                        doodle:'small question mark and squiggly thinking lines' },
            'lagi-makan': { label_id:'Lagi Makan',  label_en:'Eating',      label_ms:'Tengah Makan',   icon:'fa-utensils',          text_id:'lagi makan',   text_en:'eating',     text_ms:'tengah makan', prompt:'happy eating expression with cheeks puffed full, mouth chewing happily, satisfied bright eyes',                                              doodle:'tiny food crumbs and small spoon icon' },
            'cemberut':   { label_id:'Cemberut',    label_en:'Pouty',       label_ms:'Merajuk',        icon:'fa-face-frown',        text_id:'cemberut',     text_en:'pouty',      text_ms:'merajuk',      prompt:'cute pouty expression with lips pursed forward in pout, slight scowl, arms crossed feel, head turned slightly',                              doodle:'small grumpy cloud and tiny crossed-arm lines' },
            'lucu':       { label_id:'Lucu',        label_en:'Cute',        label_ms:'Comel',          icon:'fa-face-grin-hearts',  text_id:'lucu yaa~',    text_en:'so cute~',   text_ms:'comel ye~',    prompt:'irresistibly cute expression with bright sparkling eyes, sweet small smile, hands near cheeks in adorable pose',                              doodle:'tiny hearts and sparkle stars around the face' },
            'ohayoo':     { label_id:'Ohayoo',      label_en:'Good Morning',label_ms:'Ohayoo',         icon:'fa-sun',               text_id:'ohayoo!',      text_en:'good morning!',text_ms:'ohayoo!',    prompt:'fresh cheerful morning expression with bright smile, eyes wide and happy, slight stretching gesture, sunny glow',                            doodle:'small sun rays and tiny coffee mug icon' },
            'kesel':      { label_id:'Kesel',       label_en:'Annoyed',     label_ms:'Geram',          icon:'fa-face-angry',        text_id:'lagi kesel!!', text_en:'annoyed!!',  text_ms:'geram!!',      prompt:'mildly annoyed cute expression with furrowed brow, lips in slight scowl, hands on hips feel, indignant pout',                                doodle:'tiny steam puffs and squiggle anger marks' },
            'hmmm':       { label_id:'Hmmm',        label_en:'Thinking',    label_ms:'Hmmm',           icon:'fa-face-rolling-eyes', text_id:'Hmmm?',        text_en:'Hmmm?',      text_ms:'Hmmm?',        prompt:'thoughtful pondering expression with finger on chin, eyes looking up slightly, mouth in curious frown',                                       doodle:'small thought bubble and tiny dots above the head' },
            'love-you':   { label_id:'Love You',    label_en:'Love You',    label_ms:'Sayang Mama',    icon:'fa-heart',             text_id:'I love you!',  text_en:'I love you!',text_ms:'sayang mama!', prompt:'sweet loving expression with arms extended forming a big heart shape above head, bright smile, eyes shining with affection',                  doodle:'big heart shape outline and small floating hearts' },
            'cape':       { label_id:'Cape',        label_en:'Tired',       label_ms:'Penat',          icon:'fa-battery-quarter',   text_id:'Cape jirrr~',  text_en:'so tired~',  text_ms:'penat lah~',   prompt:'exhausted tired expression with droopy eyes, mouth in tired pout, hand wiping forehead, slumped shoulders',                                    doodle:'small sweat drop and gentle exhausted sigh lines' },
            'achoo':      { label_id:'Achoo',       label_en:'Sneeze',      label_ms:'Bersin',         icon:'fa-tissue',            text_id:'Achoo!',       text_en:'Achoo!',     text_ms:'Achoo!',       prompt:'mid-sneeze expression with eyes squinted shut, mouth open in cute sneeze, head tilted back slightly with hand near nose',                     doodle:'small splash droplets and tiny tissue icon' },
            'good-night-anak':{ label_id:'Good Night',label_en:'Good Night',label_ms:'Selamat Malam',  icon:'fa-bed',               text_id:'malem malem!', text_en:'good night!',text_ms:'selamat malam!',prompt:'peaceful sleeping expression with eyes gently closed, soft smile, hands folded near cheek, head tilted to side',                              doodle:'crescent moon and small floating Zzz with stars' },
            'gemes':      { label_id:'Gemes',       label_en:'Adorable',    label_ms:'Comel Sangat',   icon:'fa-heart-circle-bolt', text_id:'gemes aku!',   text_en:'adorbs!',    text_ms:'comel sangat!',prompt:'irresistibly adorable expression with both hands pressed to cheeks, mouth in tiny gasp of cuteness, eyes sparkling',                            doodle:'big floating hearts and many small sparkle stars' }
        }
    },
    'professional-pack': {
        vibe: 'pro',
        presets: {
            'noted':         { label_id:'Noted',           label_en:'Noted',         label_ms:'Difahami',          icon:'fa-circle-check',       text_id:'Noted',         text_en:'Noted',         text_ms:'Difahami',         prompt:'confident affirmative expression with subtle nod, slight understanding smile, eyes meeting camera with composed acknowledgment',                            doodle:'small checkmark icon and clean underline accent' },
            'setuju':        { label_id:'Setuju',          label_en:'Agree',         label_ms:'Setuju',            icon:'fa-thumbs-up',          text_id:'Setuju',        text_en:'Agree',         text_ms:'Setuju',           prompt:'agreeable approving expression with thumbs up gesture near chest, warm confident smile, head nodding slightly forward',                                       doodle:'thumbs up icon and small approval star' },
            'meeting-mode':  { label_id:'Lagi Meeting',    label_en:'In Meeting',    label_ms:'Sedang Mesyuarat',  icon:'fa-headset',            text_id:'Lagi Meeting',  text_en:'In Meeting',    text_ms:'Sedang Mesyuarat', prompt:'focused professional expression as if listening on a call, hand near ear or headset gesture, attentive engaged eyes, lips closed in concentration',           doodle:'headset icon and small soundwave lines' },
            'nego':          { label_id:'Lagi Nego',       label_en:'Negotiating',   label_ms:'Sedang Berunding',  icon:'fa-handshake',          text_id:'Lagi Nego',     text_en:'Negotiating',   text_ms:'Sedang Berunding', prompt:'thoughtful negotiation expression with slight side glance, finger raised in mid-explanation gesture, calculated composed look',                              doodle:'handshake outline and small dotted negotiation arrows' },
            'presenting':    { label_id:'Lagi Presentasi', label_en:'Presenting',    label_ms:'Sedang Bentang',    icon:'fa-chalkboard-user',    text_id:'Presentasi',    text_en:'Presenting',    text_ms:'Bentang',          prompt:'confident presenter expression with open arms gesture, engaging smile, eyes looking forward to audience, energetic but composed',                             doodle:'small chart icon and presentation arrows' },
            'deadline':      { label_id:'Kejar Deadline',  label_en:'On Deadline',   label_ms:'Kejar Tarikh',      icon:'fa-clock',              text_id:'Deadline!',     text_en:'Deadline!',     text_ms:'Tarikh Akhir!',    prompt:'urgent focused expression with hand near temple, slightly tense smile, eyes wide with determination, slight forward lean of urgency',                         doodle:'clock icon and rushed motion lines' },
            'confident-pro': { label_id:'Mantap Bos',      label_en:'Got This',      label_ms:'Boleh Bos',         icon:'fa-trophy',             text_id:'Mantap Bos',    text_en:'Got This',      text_ms:'Boleh Bos',        prompt:'confident self-assured expression with subtle smirk of capability, arms crossed or hand on chin, head held high with poise',                                  doodle:'trophy icon and small confidence sparkles' },
            'thinking-pro':  { label_id:'Mikir Strategi',  label_en:'Strategizing',  label_ms:'Sedang Fikir',      icon:'fa-chess',              text_id:'Strategi',      text_en:'Strategizing',  text_ms:'Strategi',         prompt:'analytical thinking expression with fingers on chin in classic thinker pose, eyes looking slightly upward, contemplative composed face',                       doodle:'chess piece icon and small strategic dotted lines' },
            'handshake':     { label_id:'Salaman',         label_en:'Handshake',     label_ms:'Salam Maya',        icon:'fa-handshake-simple',   text_id:'Deal!',         text_en:'Deal!',         text_ms:'Setuju!',          prompt:'professional handshake gesture with hand extended forward in greeting pose, warm trustworthy smile, eyes meeting camera with respect',                          doodle:'simple handshake outline and small deal seal icon' },
            'coffee-monday': { label_id:'Senin Kopi',      label_en:'Monday Coffee', label_ms:'Isnin Kopi',        icon:'fa-mug-saucer',         text_id:'Need coffee',   text_en:'Need coffee',   text_ms:'Perlu kopi',       prompt:'tired but determined morning expression holding coffee cup near face, eyes half-open with caffeine-need, slight wake-up smile',                                doodle:'coffee mug icon with steam swirls and weekday calendar mark' },
            'done-deal':     { label_id:'Done!',           label_en:'Done!',         label_ms:'Selesai!',          icon:'fa-circle-check',       text_id:'Done!',         text_en:'Done!',         text_ms:'Selesai!',         prompt:'satisfied accomplished expression with celebratory chin-up smile, hand making OK gesture or finger snap, eyes content with finished work',                     doodle:'large checkmark and small celebration confetti dots' },
            'appreciation':  { label_id:'Hebat!',          label_en:'Great Work!',   label_ms:'Syabas!',           icon:'fa-medal',              text_id:'Hebat!',        text_en:'Great Work!',   text_ms:'Syabas!',          prompt:'appreciative impressed expression with applause-like hand gesture near face, genuine warm smile, eyes bright with genuine approval',                          doodle:'medal ribbon icon and clean star burst' },
            'sorry-pro':     { label_id:'Mohon Maaf',      label_en:'Apologize',     label_ms:'Maaf',              icon:'fa-hand',               text_id:'Mohon Maaf',    text_en:'Apologize',     text_ms:'Mohon Maaf',       prompt:'sincere apologetic professional expression with hand slightly raised in acknowledgment, head slightly bowed, composed regretful eyes',                        doodle:'small dotted apology line and humble bow accent' },
            'congrats':      { label_id:'Selamat Ya!',     label_en:'Congrats!',     label_ms:'Tahniah!',          icon:'fa-champagne-glasses',  text_id:'Selamat!',      text_en:'Congrats!',     text_ms:'Tahniah!',         prompt:'warmly congratulatory expression with both hands clasped together in celebration, genuine wide smile, eyes shining with happiness for someone',                doodle:'champagne glasses clinking and small confetti drift' },
            'network':       { label_id:'Networking',      label_en:'Networking',    label_ms:'Networking',        icon:'fa-people-arrows',      text_id:'Networking',    text_en:'Networking',    text_ms:'Networking',       prompt:'engaging professional expression in networking mode, slight forward lean of interest, friendly approachable smile, eyes ready to connect',                    doodle:'connecting nodes lines and small business card icon' },
            'boss-mode':     { label_id:'Boss Mode',       label_en:'Boss Mode',     label_ms:'Mod Bos',           icon:'fa-user-tie',           text_id:'Boss Mode',     text_en:'Boss Mode',     text_ms:'Mod Bos',          prompt:'authoritative confident boss expression with subtle smirk, arms crossed or hand adjusting collar, commanding presence and direct gaze',                       doodle:'tie outline icon and small leader crown accent' }
        }
    },
    'lucu-pack': {
        vibe: 'funny',
        presets: {
            'julid':          { label_id:'Julid',          label_en:'Side-eye',       label_ms:'Mengumpat',       icon:'fa-eye-slash',              text_id:'julid mode',     text_en:'side-eye',       text_ms:'umpat mode',     prompt:'extreme side-eye gossipy expression with skeptical raised eyebrow, lips pursed in petty judgment, head tilted slightly with knowing smirk',                doodle:'whisper bubble lines and dotted side-eye arrow' },
            'lebay':          { label_id:'Lebay',          label_en:'Over-the-top',   label_ms:'Drama Sangat',    icon:'fa-masks-theater',          text_id:'LEBAY!',         text_en:'SO DRAMATIC',    text_ms:'DRAMA!',         prompt:'extremely overacted dramatic expression with theatrical wide eyes and gasping mouth, hands flailing dramatically near face, exaggerated theatrical pose',  doodle:'theater masks icon and over-dramatic motion lines' },
            'ngakak-guling':  { label_id:'Ngakak Guling',  label_en:'ROFL',           label_ms:'Gelak Gulingan',  icon:'fa-face-grin-squint-tears', text_id:'NGAKAK',         text_en:'ROFL',           text_ms:'GELAK!',         prompt:'helpless rolling laughter expression with body hunched over from laughing too hard, eyes squeezed shut with tears, mouth wide open in uncontrolled laugh', doodle:'rolling motion lines, tears spraying out, comic LAUGHING text bursts' },
            'baper':          { label_id:'Baper',          label_en:'Caught Feels',   label_ms:'Terasa Hati',     icon:'fa-heart-crack',            text_id:'baper banget',   text_en:'caught feels',   text_ms:'terasa hati',    prompt:'overly emotional offended expression with hurt puppy eyes, hand on chest like wounded, lips quivering between pout and protest',                            doodle:'cracked heart icon and small dramatic tear drop' },
            'sotoy':          { label_id:'Sotoy',          label_en:'Know-it-all',    label_ms:'Sotoy',           icon:'fa-graduation-cap',         text_id:'sotoy mode',     text_en:'know-it-all',    text_ms:'sotoy lah',      prompt:'cocky overconfident expression with smug raised eyebrow, finger pointed in mid-explanation gesture, condescending knowing smile',                          doodle:'graduation cap icon and pointing finger with smug arrow' },
            'mager':          { label_id:'Mager',          label_en:'Zero Energy',    label_ms:'Malas Nak Gerak', icon:'fa-couch',                  text_id:'mager bgt',      text_en:'zero motivation',text_ms:'malas habis',    prompt:'completely deflated slumped expression with eyes barely open, body slumped against couch or wall, lifeless flat mouth, total exhaustion energy',           doodle:'couch icon and motionless flat lines, slumping arrow' },
            'kepo':           { label_id:'Kepo',           label_en:'Nosy',           label_ms:'Kepoh',           icon:'fa-binoculars',             text_id:'kepo dong',      text_en:'so nosy',        text_ms:'kepoh sangat',   prompt:'overly curious peeking expression with eyes wide and leaning forward, hand cupped to ear or near mouth in eavesdropping pose, intense curiosity',           doodle:'binoculars icon and dotted curiosity arrows' },
            'gabut':          { label_id:'Gabut',          label_en:'Bored AF',       label_ms:'Bosan Mati',      icon:'fa-circle-pause',           text_id:'gabut nih',      text_en:'bored AF',       text_ms:'bosan habis',    prompt:'completely empty bored stare expression with vacant eyes, mouth flat in zero-emotion line, head propped lazily on hand, blank zoned-out face',             doodle:'pause icon and dotted boring time-passing lines' },
            'halu':           { label_id:'Halu',           label_en:'Delusional',     label_ms:'Berangan',        icon:'fa-cloud',                  text_id:'halu mode',      text_en:'delusional',     text_ms:'berangan',       prompt:'dreamy delusional expression with sparkles in eyes looking up at imaginary scene, blissful smile, head tilted in fantasy daydream pose',                    doodle:'fluffy daydream cloud and small star sparkles' },
            'php':            { label_id:'Di-PHP',         label_en:'Ghosted',        label_ms:'Kena Tipu',       icon:'fa-ghost',                  text_id:'di-PHP-in',      text_en:'got ghosted',    text_ms:'kena tipu',      prompt:'wounded betrayed expression mixing sadness and anger, brows furrowed in hurt confusion, lips parted as if about to cry-rant, eyes betrayed',                 doodle:'ghost icon trailing away and broken trust line' },
            'salting':        { label_id:'Salting',        label_en:'Awkward Crush',  label_ms:'Malu Habis',      icon:'fa-face-flushed',           text_id:'salting!',       text_en:'so awkward',     text_ms:'malu sangat',    prompt:'awkward flustered crush expression with bright red blush on cheeks, eyes darting away nervously, hand covering mouth, fidgety embarrassed energy',         doodle:'blush radiating lines and small awkward sweat drops' },
            'cabut':          { label_id:'Cabut',          label_en:"I'm Out",        label_ms:'Cabut',           icon:'fa-person-running',         text_id:'cabut dulu',     text_en:"I'm out",        text_ms:'cabut dulu',     prompt:'sneaking-out expression with body half-turned to leave, finger to lips in shush gesture, mischievous smile, eyes glancing back as if escaping',             doodle:'running figure motion lines and small dust puffs' },
            'garing':         { label_id:'Garing',         label_en:'Lame Joke',      label_ms:'Lawak Bosan',     icon:'fa-face-meh',               text_id:'garing bgt',     text_en:'so lame',        text_ms:'lawak bosan',    prompt:'forced fake-polite laugh expression with stiff awkward smile, eyes flat with embarrassment, slight head turn as if trying to escape lame joke',             doodle:'tumbleweed icon and dotted awkward silence dots' },
            'nyinyir':        { label_id:'Nyinyir',        label_en:'Snarky',         label_ms:'Sindiran',        icon:'fa-comment-dots',           text_id:'nyinyir mulu',   text_en:'always snarky',  text_ms:'sindir je',      prompt:'petty snarky expression with side-eye glance, eyebrow raised in judgment, lips in tight unimpressed smirk, condescending energy',                          doodle:'comment bubble with dots and small sass arrow' },
            'bucin':          { label_id:'Bucin',          label_en:'Simping Hard',   label_ms:'Hamba Cinta',     icon:'fa-heart-circle-bolt',      text_id:'bucin parah',    text_en:'simping hard',   text_ms:'hamba cinta',    prompt:'extreme lovestruck-pathetic expression with hearts in eyes and hands clasped at chest in worship pose, drool-like devotion smile, head tilted obsessively', doodle:'huge floating hearts and worshipful sparkle rays' },
            'kabur':          { label_id:'Kabur Aja',      label_en:'Just Run',       label_ms:'Cabut Lari',      icon:'fa-person-running',         text_id:'kabur AJA',      text_en:'just RUN',       text_ms:'lari LAH',       prompt:'comedic panic escape expression with eyes wide in alarm, body leaning hard into run motion, mouth open in alarmed shout, arms flailing back',               doodle:'speed lines and small panic exclamation marks' }
        }
    },
    'islami-pack': {
        vibe: 'islami',
        presets: {
            'assalamualaikum':   { label_id:'Assalamualaikum',   label_en:'Greetings (Peace)',   label_ms:'Assalamualaikum',     icon:'fa-hand-peace',          text_id:'Assalamualaikum',  text_en:'Assalamualaikum',  text_ms:'Assalamualaikum',         prompt:'warm respectful greeting expression with gentle smile, hand raised slightly in salam gesture or palms together in greeting, peaceful kind eyes, modest composed posture',                  doodle:'crescent moon and small star, gentle geometric line accents' },
            'waalaikumsalam':    { label_id:'Waalaikumsalam',    label_en:'And Peace to You',   label_ms:'Waalaikumussalam',    icon:'fa-hands',               text_id:'Waalaikumsalam',   text_en:'Waalaikumsalam',   text_ms:'Waalaikumussalam',        prompt:'gentle reciprocal greeting expression with warm smile, hand raised in salam reply, eyes kind and respectful, calm peaceful demeanor',                                                       doodle:'subtle Islamic geometric arch and small star accent' },
            'alhamdulillah':     { label_id:'Alhamdulillah',     label_en:'All Praise to Allah',label_ms:'Alhamdulillah',       icon:'fa-hand-holding-heart',  text_id:'Alhamdulillah',    text_en:'Alhamdulillah',    text_ms:'Alhamdulillah',           prompt:'grateful expression with hands raised near heart in thanksgiving pose, eyes softly closed or looking up with grateful smile, peaceful warm gratitude',                                       doodle:'gentle radiant light beams and small heart with sparkle' },
            'bismillah':         { label_id:'Bismillah',         label_en:'In Allah Name',       label_ms:'Bismillah',           icon:'fa-book-quran',          text_id:'Bismillah',        text_en:'Bismillah',        text_ms:'Bismillah',               prompt:'composed reverent expression with palms together in beginning prayer pose, eyes calm and focused, gentle anticipatory smile of starting something good',                                     doodle:'open book and elegant calligraphy flourish' },
            'insyaallah':        { label_id:'InsyaAllah',        label_en:'God Willing',         label_ms:'InsyaAllah',          icon:'fa-cloud-sun',           text_id:'InsyaAllah',       text_en:'InsyaAllah',       text_ms:'InsyaAllah',              prompt:'hopeful trusting expression with eyes looking gently upward, soft smile of faithful anticipation, hand near chest in sincere promise',                                                       doodle:'gentle cloud with rays of light and small star' },
            'masyaallah':        { label_id:'MasyaAllah',        label_en:'God Will',            label_ms:'MasyaAllah',          icon:'fa-star',                text_id:'MasyaAllah',       text_en:'MasyaAllah',       text_ms:'MasyaAllah',              prompt:'awestruck admiring expression with sparkling eyes wide in wonder, mouth slightly open in amazed delight, hands near face in marvel pose',                                                    doodle:'sparkle stars radiating outward and gentle light burst' },
            'subhanallah':       { label_id:'Subhanallah',       label_en:'Glory to Allah',      label_ms:'Subhanallah',         icon:'fa-sparkles',            text_id:'Subhanallah',      text_en:'Subhanallah',      text_ms:'Subhanallah',             prompt:'reverent awe expression with hand near heart, eyes gazing upward in spiritual wonder, soft amazed smile, head tilted in marvel',                                                              doodle:'soft sparkle dust and small starlight rays' },
            'astaghfirullah':    { label_id:'Astaghfirullah',    label_en:'Forgive Me Allah',    label_ms:'Astaghfirullah',      icon:'fa-hands-praying',       text_id:'Astaghfirullah',   text_en:'Astaghfirullah',   text_ms:'Astaghfirullah',          prompt:'humble apologetic expression with hands raised in supplication near face, eyes softly closed or downcast, head slightly bowed in sincere remorse',                                          doodle:'small dotted apology trail and gentle teardrop accent' },
            'idul-fitri':        { label_id:'Selamat Idul Fitri',label_en:'Eid Mubarak',         label_ms:'Selamat Hari Raya',   icon:'fa-mosque',              text_id:'Selamat Idul Fitri',text_en:'Eid Mubarak',     text_ms:'Selamat Hari Raya',       prompt:'joyful festive Eid expression with bright celebratory smile, hands raised in greeting or near heart, eyes shining with celebration, festive wear hint (kemeja koko or baju kurung)',         doodle:'crescent moon, lantern silhouette, and festive sparkles' },
            'maaf-lahir-batin':  { label_id:'Maaf Lahir Batin',  label_en:'Forgive Me Sincerely',label_ms:'Maaf Zahir & Batin', icon:'fa-handshake-angle',     text_id:'Maaf Lahir Batin', text_en:'Forgive Me Sincerely',text_ms:'Maaf Zahir & Batin',  prompt:'sincere apologetic warm expression with hands clasped together in salam pose, head slightly bowed, soft humble smile of seeking forgiveness',                                                doodle:'two hands meeting in salam and gentle heart accent' },
            'selamat-puasa':     { label_id:'Selamat Puasa',     label_en:'Happy Fasting',       label_ms:'Selamat Berpuasa',    icon:'fa-moon',                text_id:'Selamat Puasa',    text_en:'Happy Fasting',    text_ms:'Selamat Berpuasa',        prompt:'serene patient expression with peaceful gentle smile, hand near heart, eyes calm with spiritual focus, modest composed Ramadan atmosphere',                                                  doodle:'crescent moon, stars, and small lantern silhouette' },
            'buka-puasa':        { label_id:'Buka Puasa',        label_en:'Iftar Time',          label_ms:'Berbuka Puasa',       icon:'fa-bowl-food',           text_id:'Buka Puasa Yuk',   text_en:'Iftar Time',       text_ms:'Jom Berbuka',             prompt:'delighted anticipation expression with bright smile, hand near mouth or holding cup, eyes happy with relieved warmth, ready-to-break-fast joy',                                              doodle:'date fruit, water cup, and sunset glow accent' },
            'sahur':             { label_id:'Sahur Yuk',         label_en:'Sahur Time',          label_ms:'Sahur',               icon:'fa-mug-saucer',          text_id:'Sahur Yuk',        text_en:'Sahur Time',       text_ms:'Sahur',                   prompt:'sleepy but determined pre-dawn expression with droopy gentle eyes, soft tired smile, holding cup or about to eat, modest pre-dawn calm atmosphere',                                          doodle:'crescent moon, small steam swirls, and stars' },
            'yuk-shalat':        { label_id:'Yuk Shalat',        label_en:'Let Pray',            label_ms:'Jom Solat',           icon:'fa-place-of-worship',    text_id:'Yuk Shalat',       text_en:'Let Pray',         text_ms:'Jom Solat',               prompt:'gentle reminder expression with warm soft smile, hand raised in invitation gesture, eyes kind and focused, serene calling-to-prayer composed posture',                                       doodle:'small mosque silhouette and prayer beads accent' },
            'idul-adha':         { label_id:'Selamat Idul Adha', label_en:'Eid al-Adha',         label_ms:'Aidiladha',           icon:'fa-mosque',              text_id:'Selamat Idul Adha',text_en:'Eid al-Adha',      text_ms:'Selamat Aidiladha',       prompt:'reverent festive expression with respectful smile, hands near heart in solemn celebration, eyes warm with sacrificial devotion, modest festive wear',                                       doodle:'mosque silhouette, geometric pattern, and gentle palm leaves' },
            'umrah-haji':        { label_id:'Umrah/Haji',        label_en:'Going for Umrah',     label_ms:'Nak Pergi Umrah',     icon:'fa-suitcase',            text_id:'Doain ya...',      text_en:'Pray for me...',   text_ms:'Doakan ya...',            prompt:'humbled hopeful expression with hands raised in prayer near chest, eyes softly closed or looking up with spiritual longing, peaceful pilgrimage anticipation',                              doodle:'Kaaba silhouette, suitcase icon, and gentle prayer line' }
        }
    },
    'hari-besar-pack': {
        vibe: 'holiday',
        presets: {
            'tahun-baru':        { label_id:'Tahun Baru',       label_en:'Happy New Year',   label_ms:'Tahun Baru',          icon:'fa-champagne-glasses',  text_id:'Tahun Baru!',          text_en:'Happy New Year!',    text_ms:'Selamat Tahun Baru!',     prompt:'celebratory new year expression with raised arms in cheer, party-hat hint, bright joyful smile, eyes shining with countdown excitement', doodle:'fireworks bursts, champagne bubbles, and colorful confetti' },
            'natal':             { label_id:'Selamat Natal',    label_en:'Merry Christmas',  label_ms:'Selamat Natal',       icon:'fa-tree',               text_id:'Selamat Natal',        text_en:'Merry Christmas',    text_ms:'Selamat Hari Krismas',    prompt:'warm festive Christmas expression with cheerful smile, slight cozy posture, eyes warm with holiday spirit, holiday-sweater hint',         doodle:'Christmas tree silhouette, snowflakes, and gift box accent' },
            'imlek':             { label_id:'Gong Xi Fa Cai',   label_en:'Happy Lunar NY',   label_ms:'Gong Xi Fa Cai',      icon:'fa-dragon',             text_id:'Gong Xi Fa Cai',       text_en:'Gong Xi Fa Cai',     text_ms:'Gong Xi Fa Cai',          prompt:'joyful Lunar New Year expression with hands in fist-cup salute, bright prosperous smile, eyes shining with festive luck',                 doodle:'red lantern, gold coin, and small dragon silhouette' },
            'deepavali':         { label_id:'Deepavali',        label_en:'Happy Diwali',     label_ms:'Deepavali',           icon:'fa-fire',               text_id:'Selamat Deepavali',    text_en:'Happy Diwali',       text_ms:'Selamat Deepavali',       prompt:'radiant festive Deepavali expression with warm glowing smile, hands gentle in greeting, eyes shining with light-of-victory festive spirit', doodle:'diya oil lamp, rangoli pattern, and golden sparkles' },
            'valentine':         { label_id:'Valentine',        label_en:'Happy Valentine',  label_ms:'Valentine',           icon:'fa-heart',              text_id:'Be My Valentine',      text_en:'Be My Valentine',    text_ms:'Be My Valentine',         prompt:'sweet romantic Valentine expression with shy loving smile, hand holding heart shape or rose hint, eyes warm with affection',              doodle:'big floating hearts and rose silhouette' },
            'ultah-aku':         { label_id:'Ultah Aku!',       label_en:'My Birthday!',     label_ms:'Hari Jadi Aku!',      icon:'fa-cake-candles',       text_id:'It is my birthday!',   text_en:'It is my birthday!', text_ms:'Hari Jadi Aku!',          prompt:'self-celebratory birthday expression with both hands raised in cheer near face, huge joyful smile, eyes sparkling with own-day excitement',doodle:'birthday cake with candles, balloons, and confetti' },
            'ultah-kamu':        { label_id:'Ultah Kamu',       label_en:'Happy Birthday',   label_ms:'Selamat Hari Jadi',   icon:'fa-cake-candles',       text_id:'Selamat Ultah!',       text_en:'Happy Birthday!',    text_ms:'Selamat Hari Jadi!',      prompt:'warm celebratory expression with congratulatory smile, hand raised in cheers gesture, eyes shining with happiness for someone else',      doodle:'birthday cake, party hat, and small confetti drift' },
            'hari-ibu':          { label_id:'Hari Ibu',         label_en:'Mother Day',       label_ms:'Hari Ibu',            icon:'fa-heart',              text_id:'I Love You Mama',      text_en:'I Love You Mama',    text_ms:'Sayang Mama',             prompt:'tender loving expression with hands near heart, soft grateful smile, eyes warm with deep filial affection, gentle respectful posture',    doodle:'heart with flower wreath and small sparkle accent' },
            'hari-ayah':         { label_id:'Hari Ayah',        label_en:'Father Day',       label_ms:'Hari Bapa',           icon:'fa-mustache',           text_id:'Best Dad Ever',        text_en:'Best Dad Ever',      text_ms:'Ayah Terbaik',            prompt:'respectful proud expression with admiring smile, thumb up or salute gesture, eyes warm with paternal gratitude, sturdy admiring stance',  doodle:'tie outline, mustache icon, and small medal accent' },
            'kemerdekaan':       { label_id:'Hari Kemerdekaan', label_en:'Independence Day', label_ms:'Hari Kebangsaan',     icon:'fa-flag',               text_id:'Merdeka!',             text_en:'Merdeka!',           text_ms:'Merdeka!',                prompt:'patriotic proud expression with fist raised or hand on chest in salute, bright determined smile, eyes shining with national pride',       doodle:'flag silhouette, star burst, and patriotic banner' },
            'hari-guru':         { label_id:'Hari Guru',        label_en:'Teacher Day',      label_ms:'Hari Guru',           icon:'fa-chalkboard',         text_id:'Terima Kasih Guru',    text_en:'Thank You Teacher',  text_ms:'Terima Kasih Cikgu',      prompt:'respectful grateful expression with thanking smile, hand on heart or bow gesture, eyes warm with appreciation for mentor',                doodle:'apple icon, pencil, and small chalkboard accent' },
            'wisuda':            { label_id:'Wisuda!',          label_en:'Graduation!',      label_ms:'Konvokesyen!',        icon:'fa-graduation-cap',     text_id:'Akhirnya Wisuda!',     text_en:'Finally Graduated!', text_ms:'Akhirnya Konvo!',         prompt:'triumphant celebratory graduation expression with cap-throw gesture or diploma raised high, beaming proud smile, eyes brimming with achievement', doodle:'graduation cap mid-air, diploma scroll, and confetti burst' },
            'nikahan':           { label_id:'Nikahan',          label_en:'Wedding',          label_ms:'Perkahwinan',         icon:'fa-ring',               text_id:'Selamat Menikah',      text_en:'Happy Wedding',      text_ms:'Selamat Berkahwin',       prompt:'congratulatory wedding expression with warm joyful smile, hands clasped in delight near chest, eyes shining with celebration for couple', doodle:'wedding ring, bouquet silhouette, and small heart accent' },
            'bayi-baru':         { label_id:'Bayi Baru',        label_en:'New Baby',         label_ms:'Bayi Baru',           icon:'fa-baby-carriage',      text_id:'Selamat Punya Bayi',   text_en:'Congrats on Baby',   text_ms:'Tahniah Atas Bayi',       prompt:'gentle joyful expression with hands near heart in awe, soft delighted smile, eyes warm with congratulatory tenderness for newborn',       doodle:'baby bottle, pacifier, and tiny stars' },
            'anniv':             { label_id:'Anniv',            label_en:'Anniversary',      label_ms:'Ulangtahun',          icon:'fa-heart-circle-bolt',  text_id:'Happy Anniv',          text_en:'Happy Anniversary',  text_ms:'Selamat Ulangtahun',      prompt:'sweet anniversary expression with cheek-resting hand pose, dreamy loving smile, eyes warm with milestone reflection, gentle romantic vibe', doodle:'two hearts intertwined and sparkle ribbon' },
            'rezeki-baru':       { label_id:'Rezeki Baru',      label_en:'New Blessing',     label_ms:'Rezeki Baru',         icon:'fa-trophy',             text_id:'Alhamdulillah Rezeki', text_en:'Blessed!',           text_ms:'Alhamdulillah Rezeki',    prompt:'humble triumphant expression with hands raised in thankful celebration, grateful glowing smile, eyes shining with received blessings',    doodle:'trophy, gentle radiant light, and small dollar/star accent' }
        }
    },
    'sekolah-pack': {
        vibe: 'school',
        presets: {
            'lagi-belajar':      { label_id:'Lagi Belajar',     label_en:'Studying',         label_ms:'Sedang Belajar',      icon:'fa-book',                text_id:'Lagi Belajar',         text_en:'Studying',           text_ms:'Sedang Belajar',          prompt:'focused studious expression with eyes on a book or laptop, pencil in hand, slight concentration furrow, immersed quiet posture',         doodle:'open book, pencil, and small thought bubble' },
            'tugas-numpuk':      { label_id:'Tugas Numpuk',     label_en:'Tons of HW',       label_ms:'Banyak Kerja Rumah',  icon:'fa-folder-tree',         text_id:'Tugas Numpuk!',        text_en:'Tons of HW!',        text_ms:'Banyak Kerja Rumah!',     prompt:'overwhelmed exhausted expression with hand on forehead, papers/folders visible, eyes wide with overload panic, slumped frustrated posture',doodle:'stacked papers piling up and exclamation marks' },
            'lagi-uts':          { label_id:'Lagi UTS',         label_en:'Midterm Week',     label_ms:'Sedang Pertengahan',  icon:'fa-pen-clip',            text_id:'Lagi UTS',             text_en:'Midterm Week',       text_ms:'Sedang Pertengahan',      prompt:'tense focused exam expression with eyes glued forward, pencil in mid-write, mild panic but determined energy, exam-room atmosphere',     doodle:'clock ticking, pencil, and small exam paper' },
            'lagi-uas':          { label_id:'Lagi UAS',         label_en:'Finals Week',      label_ms:'Sedang Akhir',        icon:'fa-clock',               text_id:'Lagi UAS!!!',          text_en:'Finals Week!!!',     text_ms:'Sedang Akhir!!!',         prompt:'desperate exhausted finals expression with hand tugging hair, papers scattered, eyes wide with caffeine-fueled determination',          doodle:'multiple clocks, coffee cup, and frantic scribbles' },
            'skripsi':           { label_id:'Skripsi Hell',     label_en:'Thesis Hell',      label_ms:'Tesis Sengsara',      icon:'fa-skull',               text_id:'Skripsi Aja Belum',    text_en:'Thesis Hell',        text_ms:'Tesis Sengsara',          prompt:'utterly drained zombie-like expression with dead eyes and disheveled hair, slumped over laptop, soulless determined-to-survive face',   doodle:'broken pencils, crumpled papers, and small skull accent' },
            'bolos':             { label_id:'Bolos Aja',        label_en:'Skip Class',       label_ms:'Ponteng Aja',         icon:'fa-person-running',      text_id:'Bolos Aja',            text_en:'Let Skip',           text_ms:'Ponteng Lah',             prompt:'mischievous sneaky expression with finger on lips in shush gesture, body half-turned to escape, playful eyes with rebellious grin',     doodle:'sneaking footprints and small dust trail' },
            'ngantuk-kelas':     { label_id:'Ngantuk Kelas',    label_en:'Sleepy in Class',  label_ms:'Mengantuk Kelas',     icon:'fa-bed',                 text_id:'Ngantuk Banget',       text_en:'So Sleepy',          text_ms:'Mengantuk Sangat',        prompt:'sleepy struggling-to-stay-awake expression with droopy half-closed eyes, head propped on hand, slight yawn, classroom-bored atmosphere', doodle:'Zzz floating up and tiny stars of sleepiness' },
            'kerja-kelompok':    { label_id:'Tugas Kelompok',   label_en:'Group Project',    label_ms:'Tugas Kumpulan',      icon:'fa-users',               text_id:'Aku Doang Yang Kerja', text_en:'Doing All The Work', text_ms:'Aku Sorang Buat',         prompt:'frustrated tired expression with deadpan stare, hand on forehead, papers scattered, eyes flat with group-work betrayal energy',          doodle:'multiple silhouettes with one highlighted and frustration lines' },
            'nilai-bagus':       { label_id:'Nilai Bagus',      label_en:'Top Marks',        label_ms:'Markah Terbaik',      icon:'fa-medal',               text_id:'A+ Yeay!',             text_en:'A+ Yeah!',           text_ms:'A+ Yeay!',                prompt:'triumphant celebratory expression with paper raised high in fist pump, beaming proud smile, eyes shining with academic victory',         doodle:'A+ paper, medal ribbon, and sparkle confetti' },
            'nilai-jelek':       { label_id:'Nilai Jelek',      label_en:'Bad Grade',        label_ms:'Markah Teruk',        icon:'fa-face-frown-open',     text_id:'Nilainya Apa Ini',     text_en:'What Is This Grade', text_ms:'Markah Apa Ni',           prompt:'shocked disappointed expression with mouth open in disbelief, eyes wide on paper held in hand, hand on temple in dismay',                doodle:'red paper with circle and squiggly disappointment lines' },
            'pulang-sekolah':    { label_id:'Pulang Sekolah',   label_en:'School Out',       label_ms:'Balik Sekolah',       icon:'fa-school',              text_id:'Akhirnya Pulang!',     text_en:'Finally Home!',      text_ms:'Akhirnya Balik!',         prompt:'relieved cheerful expression with both arms raised in liberation, beaming smile, eyes shining with school-out freedom energy',           doodle:'school building silhouette and freedom sparkle burst' },
            'liburan':           { label_id:'Libur Sekolah',    label_en:'School Break',     label_ms:'Cuti Sekolah',        icon:'fa-umbrella-beach',      text_id:'Liburan Yeay!',        text_en:'Vacation Yeah!',     text_ms:'Cuti Yeay!',              prompt:'blissful vacation expression with hands behind head, dreamy relaxed smile, eyes closed in pure leisure bliss, beach-vacation atmosphere',doodle:'beach umbrella, sun, and palm leaf accent' },
            'wisuda-yes':        { label_id:'Akhirnya Wisuda',  label_en:'Finally Grad',     label_ms:'Akhirnya Konvo',      icon:'fa-graduation-cap',     text_id:'Akhirnya Wisuda!',     text_en:'Finally Grad!',      text_ms:'Akhirnya Konvo!',         prompt:'triumphant emotional graduation expression with cap raised, tearful proud smile, eyes brimming with relief and pride, accomplished vibe',doodle:'graduation cap, diploma scroll, and burst sparkles' },
            'tugas-malam':       { label_id:'Begadang Tugas',   label_en:'All-Nighter',      label_ms:'Berjaga Tugas',       icon:'fa-mug-saucer',          text_id:'Begadang Lagi',        text_en:'All-Nighter Again',  text_ms:'Berjaga Lagi',            prompt:'exhausted determined late-night expression with bags under eyes, coffee cup near face, slight zombie-stare at screen, midnight study vibe',doodle:'moon, coffee cup with steam, and clock past midnight' },
            'dipanggil-guru':    { label_id:'Dipanggil Guru',   label_en:'Teacher Called',   label_ms:'Cikgu Panggil',       icon:'fa-bell',                text_id:'Mati Aku',             text_en:'I am Doomed',        text_ms:'Habislah Aku',            prompt:'panicked nervous expression with gulping throat, wide eyes looking sideways toward authority, stiff bracing-for-trouble posture',        doodle:'sweat drops and small alarm bell' },
            'senin-pagi':        { label_id:'Senin Pagi',       label_en:'Monday Morning',   label_ms:'Pagi Isnin',          icon:'fa-cloud-sun',           text_id:'Senin Pagi...',        text_en:'Monday morning...',  text_ms:'Pagi Isnin...',           prompt:'reluctant tired Monday expression with half-open eyes, slumped shoulders, mug in hand, classic week-restart dread atmosphere',           doodle:'calendar showing Monday, alarm clock, and coffee cup' }
        }
    },
    'foodie-pack': {
        vibe: 'foodie',
        presets: {
            'lagi-laper':        { label_id:'Lagi Laper',       label_en:'So Hungry',        label_ms:'Lapar Sangat',        icon:'fa-bowl-rice',           text_id:'Laper Banget',         text_en:'Starving',           text_ms:'Lapar Sangat',            prompt:'desperately hungry expression with hand on growling stomach, eyes wide and pleading toward food, mouth slightly open in anticipation',   doodle:'fork knife crossed, stomach growl waves, and food cloud thought' },
            'kenyang':           { label_id:'Kenyang Banget',   label_en:'So Full',          label_ms:'Kenyang Sangat',      icon:'fa-belly',               text_id:'Kenyang Banget',       text_en:'So Full',            text_ms:'Kenyang Sangat',          prompt:'satisfied stuffed expression with hands patting full belly, content drowsy smile, eyes half-closed in post-meal bliss',                  doodle:'puffy belly cloud and small zZ relaxation lines' },
            'nasi-padang':       { label_id:'Nasi Padang',      label_en:'Padang Rice',      label_ms:'Nasi Padang',         icon:'fa-pepper-hot',          text_id:'Nasi Padang Wajib',    text_en:'Padang Rice Time',   text_ms:'Nasi Padang Memang',      prompt:'delighted Indonesian-food-lover expression with hand near mouth in anticipation, eyes bright with cuisine pride, mouth slightly open',   doodle:'plate of rice with sides and chili pepper accent' },
            'nasi-lemak':        { label_id:'Nasi Lemak',       label_en:'Nasi Lemak',       label_ms:'Nasi Lemak',          icon:'fa-egg',                 text_id:'Nasi Lemak Best',      text_en:'Nasi Lemak Best',    text_ms:'Nasi Lemak Memang Best',  prompt:'proud Malaysian-food expression with thumbs up, beaming smile of national pride, eyes warm with food-heritage joy',                       doodle:'banana leaf wrap, fried egg, and pandan leaf' },
            'bakso':             { label_id:'Bakso',            label_en:'Meatballs',        label_ms:'Bakso',               icon:'fa-bowl-food',           text_id:'Bakso Time',           text_en:'Meatball Time',      text_ms:'Masa Bakso',              prompt:'eager warm expression with spoon raised near mouth, steam-warmed cheeks, eyes happy at hot meatball soup anticipation',                  doodle:'steaming bowl with meatballs and small steam swirls' },
            'mie-ayam':          { label_id:'Mie Ayam',         label_en:'Chicken Noodles',  label_ms:'Mi Ayam',             icon:'fa-bowl-food',           text_id:'Mie Ayam Sedap',       text_en:'Chicken Noodle Yum', text_ms:'Mi Ayam Sedap',           prompt:'savoring noodle expression with chopsticks lifting noodles near mouth, half-closed satisfied eyes, deep happy smile mid-slurp',          doodle:'noodle strands, chopsticks, and chicken silhouette' },
            'boba':              { label_id:'Boba Time',        label_en:'Bubble Tea',       label_ms:'Masa Boba',           icon:'fa-mug-saucer',          text_id:'Boba Dulu',            text_en:'Boba First',         text_ms:'Boba Dulu',               prompt:'trendy delighted expression with straw between lips drinking boba, eyes bright with milky tea joy, casual cute boba-shop atmosphere',    doodle:'bubble tea cup with straw and tapioca pearls' },
            'kopi':              { label_id:'Lagi Ngopi',       label_en:'Coffee Time',      label_ms:'Sedang Kopi',         icon:'fa-mug-hot',             text_id:'Butuh Kopi',           text_en:'Need Coffee',        text_ms:'Perlu Kopi',              prompt:'caffeine-craving expression with both hands on coffee mug near face, eyes half-closed inhaling aroma, drowsy-grateful smile',            doodle:'steaming coffee cup, beans, and small swirl' },
            'pedes':             { label_id:'Pedeesss',         label_en:'So Spicy',         label_ms:'Pedas Sangat',        icon:'fa-pepper-hot',          text_id:'PEDES BGT',            text_en:'SO SPICY',           text_ms:'PEDAS GILA',              prompt:'overwhelmed spicy reaction expression with red flushed cheeks, mouth open with tongue out, sweat drops, watering eyes from chili heat', doodle:'red chili pepper, flame burst, and sweat droplets' },
            'manis':             { label_id:'Manisnya',         label_en:'So Sweet',         label_ms:'Manis Sangat',        icon:'fa-candy-cane',          text_id:'Manisnyaaa',           text_en:'So Sweeeet',         text_ms:'Manisnyaaa',              prompt:'delighted sweet-tooth expression with sparkles in eyes, hand on cheek in delighted pose, sugar-bliss smile with slight closed-eye joy',  doodle:'small candy, heart sparkles, and sugar dust' },
            'diet':              { label_id:'Diet Lagi',        label_en:'On a Diet',        label_ms:'Sedang Diet',         icon:'fa-leaf',                text_id:'Diet Mode',            text_en:'Diet Mode On',       text_ms:'Mode Diet',               prompt:'reluctant healthy-eating expression with salad fork near mouth, forced determined smile, eyes glancing sadly at junk-food memory',       doodle:'green salad bowl and small forbidden donut with X' },
            'cheating-day':      { label_id:'Cheating Day',     label_en:'Cheat Day',        label_ms:'Hari Cheat',          icon:'fa-burger',              text_id:'Cheating Day!',        text_en:'Cheat Day!',         text_ms:'Hari Cheat!',             prompt:'gleeful indulgent expression with huge burger or pizza near mouth, mischievous excited smile, eyes alight with guilty pleasure',         doodle:'burger, fries, and small celebration sparkles' },
            'cuci-mulut':        { label_id:'Cuci Mulut',       label_en:'Dessert Time',     label_ms:'Cuci Mulut',          icon:'fa-ice-cream',           text_id:'Cuci Mulut Yuk',       text_en:'Dessert Time',       text_ms:'Cuci Mulut Lah',          prompt:'sweet anticipatory dessert expression with spoon in hand near ice cream cone, dreamy delighted smile, eyes shining with sugar joy',     doodle:'ice cream cone, small cake slice, and sparkle accent' },
            'cobain':            { label_id:'Coba Dong',        label_en:'Try This',         label_ms:'Cuba Lah',            icon:'fa-spoon',               text_id:'Coba Dong Sumpah Enak',text_en:'Try This Promise',   text_ms:'Cuba Lah Sumpah Sedap',   prompt:'persuasive food-loving expression with spoon extended forward in offering pose, encouraging warm smile, eyes bright with food-pride',    doodle:'spoon with food bite, small heart, and exclamation mark' },
            'enak-banget':       { label_id:'Enak Banget',      label_en:'Too Good',         label_ms:'Sedap Sangat',        icon:'fa-face-grin-stars',     text_id:'Enak Banget Sumpah',   text_en:'So Good I Swear',    text_ms:'Sedap Gila Sumpah',       prompt:'ecstatic food-praise expression with fingers in chefs-kiss gesture, eyes closed in pure flavor bliss, deep satisfied smile',             doodle:'chefs kiss fingers, stars, and small fire emoji' },
            'gak-suka':          { label_id:'Gak Suka',         label_en:'Don Like It',      label_ms:'Tak Suka',            icon:'fa-face-grimace',        text_id:'Aku Gak Suka',         text_en:'Not For Me',         text_ms:'Tak Suka Lah',            prompt:'polite rejecting expression with hand wave-off gesture, slightly grimaced smile, eyes apologetic but firm in food-refusal',              doodle:'fork crossed out and small no-symbol' }
        }
    },
};

const IDENTITY_PREAMBLE = `Use the uploaded reference photo as the SAME PERSON in this image. Preserve their real facial features, identity, hair, and skin tone exactly as in the reference photo \u2014 the face must stay consistent and recognizable. Do NOT change the person's face.`;

function renderTemplateGrid() {
    const grid = document.getElementById('template-grid');
    if (!grid) return;
    grid.innerHTML = '';
    TEMPLATE_META.forEach(tpl => {
        const isSelected = state.selectedTemplate === tpl.id;
        const labelKey = 'template_' + tpl.id.replace(/-/g, '_');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.template = tpl.id;
        btn.className = `relative rounded-xl overflow-hidden p-3 flex flex-col items-center gap-1.5 transition-all ${isSelected ? 'ring-4 ring-purple-400 scale-[1.03] shadow-lg' : 'hover:scale-[1.02] hover:shadow-md'}`;
        btn.style.background = tpl.gradient;
        btn.style.minHeight = '92px';
        const txtColor = tpl.textDark ? '#1F2937' : '#FFFFFF';
        btn.innerHTML = `
            ${tpl.isHero ? '<span class="absolute top-1 right-1 text-[10px] font-bold bg-white/30 text-white px-1.5 py-0.5 rounded">&#x2B50;</span>' : ''}
            <i class="fas ${tpl.icon} text-2xl" style="color:${txtColor}"></i>
            <span class="text-xs font-semibold leading-tight" style="color:${txtColor}">${t(labelKey)}</span>
        `;
        btn.addEventListener('click', () => handleTemplateSwitch(tpl.id));
        grid.appendChild(btn);
    });
}

function handleTemplateSwitch(newId) {
    if (state.selectedTemplate === newId) return;
    const hadSelection = state.selectedExpressions.length > 0 ||
                         state.customSlots.some(s => s.expression && s.expression.trim());
    state.selectedTemplate = newId;
    state.selectedExpressions = [];
    state.selectedVariant = 'default';
    state.customSlots = [];
    renderTemplateGrid();
    if (typeof renderExpressionsSection === 'function') renderExpressionsSection();
    updateGenerateButtonState();
    if (hadSelection) {
        toast(t('switch_reset_info'), 'info', 2500);
    }
}

// ============ PACK OPENERS ============
const PACK_OPENERS = {
    'expression-pack':  ['Render this person with the following expression and pose', 'EXPRESSION'],
    'mood-pack':        ['Render this person embodying the following mood', 'MOOD'],
    'reaction-pack':    ['Render this person with this exaggerated reaction', 'REACTION'],
    'pacar-pack':       ['Render this person with the following romantic expression and pose for sending to a partner', 'ROMANTIC GESTURE'],
    'anak-pack':        ['Render this person with the following cute kid-style expression', 'EXPRESSION'],
    'professional-pack':['Render this person in business-casual professional attire feel with the following expression and pose', 'EXPRESSION'],
    'lucu-pack':        ['Render this person with HIGHLY EXAGGERATED comedic expression (push it to comic-strip intensity)', 'EXPRESSION'],
    'islami-pack':      ['Render this person with the following Islamic respectful expression and pose', 'EXPRESSION'],
    'hari-besar-pack':  ['Render this person with the following festive celebration expression and pose', 'HOLIDAY MOMENT'],
    'sekolah-pack':     ['Render this person with the following student-life expression and pose', 'SCHOOL MOMENT'],
    'foodie-pack':      ['Render this person with the following food-related expression and pose', 'FOOD MOMENT']
};

// ============ PACK VARIANTS \u2014 4 per pack \u00D7 11 packs = 44 total ============
const PACK_VARIANTS = {
    'expression-pack': {
        'default':  { label_id:'Cream Soft',     label_en:'Cream Soft',      label_ms:'Cream Lembut',
            bg:'Background: plain cream-colored background with soft studio lighting, clean and minimal aesthetic.',
            text:'Add hand-written aesthetic text reading "{TEXT}" placed naturally near the head or bottom, in casual doodle handwriting font with imperfect organic strokes (NOT a typed font).',
            decor:'Add small white doodle decorations: {DOODLE}, drawn in thin white outline hand-drawn style.',
            style:'realistic photography, high detail, sticker-pack aesthetic with white outline glow around the subject, soft pastel cream tone, instagrammable kawaii vibe.' },
        'bw':       { label_id:'Hitam Putih',    label_en:'Black & White',   label_ms:'Hitam Putih',
            bg:'Background: pure white or soft off-white background with crisp black-and-white aesthetic, high-contrast monochrome film-photo lighting.',
            text:'Add bold sans-serif text reading "{TEXT}" placed near the head or in a corner, in solid black or charcoal-gray, clean editorial typography.',
            decor:'Add minimalist black line-art decorations: {DOODLE}, drawn in thin black outline only \u2014 pure monochrome.',
            style:'realistic black-and-white photography of the person, high-contrast monochrome aesthetic, magazine editorial sticker vibe, sophisticated and timeless.' },
        'popart':   { label_id:'Pop Art',        label_en:'Pop Art',         label_ms:'Pop Art',
            bg:'Background: bold pop-art duotone (hot pink + electric yellow, or cyan + orange) with Ben-Day dot pattern overlay, Roy-Lichtenstein retro comic aesthetic.',
            text:'Add Pop-Art comic text reading "{TEXT}" with thick black outline and bright color fill, vintage comic-strip lettering style.',
            decor:'Add Pop-Art decorations: {DOODLE}, in bold black outline with Ben-Day dots and bright color fill, retro comic-strip vibe.',
            style:'photorealistic face with Pop-Art duotone treatment overlay, vintage 60s comic-strip aesthetic, vibrant and graphic.' },
        'indie':    { label_id:'Indie Y2K',      label_en:'Indie Y2K',       label_ms:'Indie Y2K',
            bg:'Background: dreamy gradient with film-grain texture (lavender\u2192peach or mint\u2192pink), Y2K nostalgic aesthetic with iridescent shimmer.',
            text:'Add playful curvy text reading "{TEXT}" in bubble or fluid font with chrome/holographic fill, Y2K typography vibe.',
            decor:'Add Y2K decorations: {DOODLE}, in chrome/silver or iridescent style with butterfly, sparkle, and dotted-line accents.',
            style:'photorealistic person with dreamy Y2K indie aesthetic, slightly grainy film overlay, nostalgic 2000s sticker vibe.' }
    },
    'mood-pack': {
        'default':    { label_id:'Pastel Dreamy', label_en:'Pastel Dreamy',  label_ms:'Pastel Mimpi',
            bg:'Background: soft pastel gradient (gentle pinks, lavenders, peach tones blending), dreamy minimal aesthetic with diffused soft lighting.',
            text:'Add minimalist hand-written text reading "{TEXT}" placed gracefully in negative space, in elegant cursive doodle font with thin organic strokes.',
            decor:'Add subtle decorative elements: {DOODLE}, drawn in soft white or pastel-tinted thin lines.',
            style:'soft cinematic atmospheric lighting, dreamy mood-board aesthetic, Pinterest-worthy soft tones, ethereal sticker vibe with delicate outline.' },
        'cinematic':  { label_id:'Cinematic Film', label_en:'Cinematic Film', label_ms:'Sinematik',
            bg:'Background: cinematic teal-and-orange film grading with anamorphic lens-flare hint, moody atmospheric depth, soft film grain.',
            text:'Add subtle cinematic subtitle text reading "{TEXT}" at the bottom of the frame, in thin Helvetica-style font with subtle drop shadow, like a film title card.',
            decor:'Add cinematic decorations: {DOODLE}, in thin desaturated outline with lens-flare accent, minimal and atmospheric.',
            style:'cinematic film-still photography aesthetic, teal/orange color grading, dramatic moody atmosphere, A24-film-poster sticker vibe.' },
        'cottage':    { label_id:'Cottagecore',    label_en:'Cottagecore',    label_ms:'Cottagecore',
            bg:'Background: warm cottagecore wildflower meadow blur (sage green, dusty rose, wheat gold), soft natural sunlight filtering through.',
            text:'Add gentle handwritten text reading "{TEXT}" in vintage cursive script, in soft sepia or sage green ink, like an old journal.',
            decor:'Add cottagecore decorations: {DOODLE}, in delicate botanical line-art (pressed flowers, vines, butterflies, small mushrooms).',
            style:'pastoral cottagecore aesthetic, warm natural light, soft and earthy palette, vintage countryside sticker vibe.' },
        'sunset':     { label_id:'Sunset Glow',    label_en:'Sunset Glow',    label_ms:'Cahaya Senja',
            bg:'Background: vibrant sunset gradient (deep purple\u2192hot pink\u2192orange\u2192gold) with sun-flare warm glow, magic-hour lighting.',
            text:'Add dreamy text reading "{TEXT}" in flowy cursive with warm gold or coral color, slight glow halo effect.',
            decor:'Add sunset decorations: {DOODLE}, in coral or gold outline with sun rays, palm silhouettes, or shimmer dots.',
            style:'warm magic-hour photography, golden glow on face, sunset-aesthetic sticker vibe, instagram-sunset romantic mood.' }
    },
    'reaction-pack': {
        'default':   { label_id:'Yellow Meme',   label_en:'Yellow Meme',     label_ms:'Meme Kuning',
            bg:'Background: bold solid yellow #FCD34D background, high contrast with subject, classic meme-image flat color.',
            text:'Add bold all-caps meme text reading "{TEXT}" prominently top or bottom, in thick Impact-style font with strong black outline.',
            decor:'Add exaggerated cartoon decorations: {DOODLE}, in bold cartoon outline with high-contrast black lines.',
            style:'realistic photography with EXTRA EXAGGERATED expression, meme-pack aesthetic, comic book/reaction-image vibe, sharp contrast, viral-ready.' },
        'red':       { label_id:'Merah Vivid',   label_en:'Red Vivid',       label_ms:'Merah Vivid',
            bg:'Background: vivid scarlet red #DC2626 solid background, max-saturation high-impact flat color, attention-grabbing.',
            text:'Add bold all-caps meme text reading "{TEXT}" prominently, in thick white Impact-style font with thick black outline for max contrast.',
            decor:'Add bold cartoon decorations: {DOODLE}, in stark white outline with red drop-shadow, urgent comic-strip vibe.',
            style:'high-saturation reaction-image style on bright red, urgent loud meme energy, viral-ready aesthetic, photorealistic face.' },
        'electric':  { label_id:'Electric Biru', label_en:'Electric Blue',   label_ms:'Biru Elektrik',
            bg:'Background: electric blue #2563EB solid background with subtle digital glitch hint, vibrant cyber-meme aesthetic.',
            text:'Add bold neon text reading "{TEXT}" in white or cyan with glow halo, futuristic Impact-style font.',
            decor:'Add digital cyber decorations: {DOODLE}, in cyan/white neon outline with glitch fragments and pixel dots.',
            style:'cyber-meme aesthetic on electric blue, neon glow accents, futuristic viral sticker vibe, photorealistic face with edge sharpness.' },
        'manga':     { label_id:'Manga Panel',   label_en:'Manga Panel',     label_ms:'Manga Panel',
            bg:'Background: black-and-white manga-panel background with screentone halftone dots and speed lines emanating from subject.',
            text:'Add bold manga sound-effect text reading "{TEXT}" in chunky katakana-inspired font, black with white outline (or vice versa).',
            decor:'Add manga decorations: {DOODLE}, in stark black ink lines with screentone shading, speed-lines and impact-stars.',
            style:'photorealistic face with manga-panel treatment, B&W ink-comic aesthetic, dramatic speed-lines and screentones, anime-influenced sticker vibe.' }
    },
    'pacar-pack': {
        'default':   { label_id:'Pink Manis',     label_en:'Sweet Pink',      label_ms:'Pink Manis',
            bg:'Background: soft romantic gradient (gentle blush pink, peachy rose, warm cream, dreamy lavender blending), warm sweet lighting with subtle glow.',
            text:'Add hand-written aesthetic text reading "{TEXT}" naturally near the head or in negative space, in casual cursive sweetheart handwriting (NOT typed).',
            decor:'Add cute romantic decorations: {DOODLE}, in thin pink/rose hand-drawn outline with sparkle accents.',
            style:'realistic photography with sweet romantic vibe, intimate warm sticker aesthetic, white/pink outline glow, soft pastel rose tones.' },
        'sunset':    { label_id:'Sunset Date',    label_en:'Sunset Date',     label_ms:'Senja Cinta',
            bg:'Background: golden-hour sunset gradient (warm gold\u2192coral\u2192soft purple), romantic-date magic-hour glow, dreamy outdoor evening vibe.',
            text:'Add flowing handwritten text reading "{TEXT}" in warm gold or rose-gold cursive font, with soft halo glow.',
            decor:'Add date decorations: {DOODLE}, in gold/rose-gold outline with sun rays, small hearts, and shimmer particles.',
            style:'romantic golden-hour photography, sunset glow on subject face, evening-date sticker aesthetic, wistful warm romance.' },
        'vintage':   { label_id:'Vintage Polaroid', label_en:'Vintage Polaroid', label_ms:'Polaroid Klasik',
            bg:'Background: vintage Polaroid-frame look (warm sepia cream border with faded center photo), soft 70s film grain, instant-photo nostalgia.',
            text:'Add handwritten Sharpie-style text reading "{TEXT}" on the bottom polaroid border, in casual marker handwriting in dark blue or black.',
            decor:'Add vintage decorations: {DOODLE}, drawn casually on the polaroid frame in marker outline (small doodled hearts, stars, dates).',
            style:'vintage polaroid photography aesthetic, sepia warmth and film grain, scrapbook-romantic sticker vibe, nostalgic 70s/80s couple-photo feel.' },
        'kdrama':    { label_id:'K-Drama',         label_en:'K-Drama',         label_ms:'K-Drama',
            bg:'Background: dreamy cherry blossom park or aesthetic Korean-cafe background with soft bokeh, pink sakura petals drifting, K-drama soft glow.',
            text:'Add elegant minimalist text reading "{TEXT}" in soft pink or muted rose Hangul-inspired sans-serif font, restrained and aesthetic.',
            decor:'Add K-drama decorations: {DOODLE}, in delicate pink line-art with sakura petals, small subtitle-style bracket framing.',
            style:'K-drama cinematic photography, cherry-blossom soft palette, swoon-worthy romantic aesthetic, Korean-cafe sticker vibe.' }
    },
    'anak-pack': {
        'default':    { label_id:'Pastel Lembut',  label_en:'Soft Pastel',    label_ms:'Pastel Lembut',
            bg:'Background: clean simple solid background \u2014 soft white, light pastel cream, or gentle pale pink \u2014 minimal and clutter-free.',
            text:'TEXT PLACEMENT (IMPORTANT): Add cute hand-written text reading "{TEXT}" placed at the BOTTOM-CENTER of the frame, directly below the photo, centered horizontally, in cute kawaii kid handwriting (warm brown or dusty pink color).',
            decor:'Add small subtle decorations: {DOODLE}, in thin hand-drawn outline style around the bottom text area.',
            style:'realistic photography (face unchanged), clean kid-friendly sticker aesthetic, white/soft outline, bright cheerful tones, perfect for baby/child sticker pack.' },
        'adventure':  { label_id:'Petualangan',    label_en:'Adventure',      label_ms:'Pengembaraan',
            bg:'Background: bright outdoor playground scene (sunny blue sky, green grass field, or treehouse hint) with adventure-y warm sunlight.',
            text:'Add bold playful text reading "{TEXT}" at the bottom-center in chunky kid-friendly font (like crayon writing), in bright primary color (red, blue, or yellow).',
            decor:'Add adventure decorations: {DOODLE}, in bold crayon-style outline with small adventure icons (compass, star, leaf, footprint).',
            style:'photorealistic kid in adventurous outdoor setting, bright cheerful exploration vibe, playful adventure-storybook sticker aesthetic.' },
        'kawaii':     { label_id:'Kawaii Japan',   label_en:'Kawaii Japan',   label_ms:'Kawaii Jepun',
            bg:'Background: soft sakura-pink with floating cherry blossom petals, Japanese kawaii aesthetic with pastel-pink dreamy atmosphere.',
            text:'Add super cute kawaii text reading "{TEXT}" at the bottom-center in rounded bubble font with tiny smiley face accent, in soft pink or pastel purple.',
            decor:'Add kawaii decorations: {DOODLE}, in pastel pink/lavender line-art with sakura petals, small bunnies, and cute star accents.',
            style:'photorealistic kid with kawaii Japanese aesthetic, sakura-petals dreamy atmosphere, super-cute sticker vibe with chibi-anime influence (face still photorealistic).' },
        'birthday':   { label_id:'Pesta Ultah',    label_en:'Birthday Party', label_ms:'Pesta Hari Jadi',
            bg:'Background: festive birthday party scene with colorful confetti drift, scattered balloons, and party-streamers, bright joyful atmosphere.',
            text:'Add party-themed text reading "{TEXT}" at the bottom-center in fun bouncy font with mini-party-hat accent, in bright multicolor (rainbow gradient or alternating colors).',
            decor:'Add birthday decorations: {DOODLE}, in bright multicolor cartoon outline with balloons, cake slices, party hats, and confetti sparkles.',
            style:'photorealistic kid in birthday-party setting, joyful celebration vibe, party-time sticker aesthetic perfect for HBD greetings.' }
    },
    'professional-pack': {
        'default':    { label_id:'Korporat Biru',  label_en:'Corporate Blue', label_ms:'Korporat Biru',
            bg:'Background: clean modern gradient (cool blue #E0E7FF blending to soft white #FAFAFA), professional studio lighting that\'s flattering and credible.',
            text:'Add modern sans-serif BOLD text reading "{TEXT}" in upper-left or lower-right corner, in clean LinkedIn-style typography (slate-gray or dark navy).',
            decor:'Add minimalist line-art decorations: {DOODLE}, in thin slate-gray outline (tasteful, corporate, NOT colorful).',
            style:'photorealistic LinkedIn-friendly headshot aesthetic, premium and credible, suitable for business profile/professional chat. Polished and trustworthy.' },
        'startup':    { label_id:'Startup Casual', label_en:'Startup Casual', label_ms:'Startup Santai',
            bg:'Background: modern co-working space hint (sage green or warm beige wall with subtle plant blur, or bright loft-window glow), startup-casual atmosphere.',
            text:'Add modern sans-serif text reading "{TEXT}" in casual lowercase typography, in warm slate or muted green, friendly approachable feel.',
            decor:'Add startup decorations: {DOODLE}, in warm muted outline (small laptop, coffee, plant, or sticky-note icons).',
            style:'photorealistic startup-employee aesthetic, casual professional vibe, warm co-working sticker feel, approachable and modern.' },
        'formal':     { label_id:'Formal Hitam',   label_en:'Black Tie Formal', label_ms:'Formal Hitam',
            bg:'Background: elegant deep navy or black charcoal background with subtle gold-accent border, ultra-premium formal atmosphere.',
            text:'Add elegant serif text reading "{TEXT}" in metallic gold or champagne color, classic luxury typography (Didot or Bodoni-style).',
            decor:'Add formal decorations: {DOODLE}, in thin gold outline (subtle scroll-flourish, monogram-frame, or small medal accent).',
            style:'photorealistic black-tie formal headshot, luxury executive aesthetic, premium golden-accent sticker vibe, gala-event feel.' },
        'minimal':    { label_id:'Minimal Putih',  label_en:'Modern Minimal', label_ms:'Minimal Moden',
            bg:'Background: pure clean white #FFFFFF with very subtle gradient or texture, ultra-minimal aesthetic, almost-blank canvas.',
            text:'Add ultra-thin geometric sans-serif text reading "{TEXT}" placed in negative space, in light gray or thin black, restrained editorial typography.',
            decor:'Add minimal decorations: {DOODLE}, in single thin black line (one-stroke minimalist) \u2014 extremely restrained.',
            style:'photorealistic ultra-minimal aesthetic, Scandinavian-design sticker vibe, gallery-clean professional feel, modern and timeless.' }
    },
    'lucu-pack': {
        'default':    { label_id:'Komik Kuning',   label_en:'Comic Yellow',   label_ms:'Komik Kuning',
            bg:'Background: warm yellow solid color (#FDE68A) with subtle halftone dot pattern overlay (comic book newsprint style).',
            text:'Add chunky cartoon bubble text reading "{TEXT}" prominently near head, in thick comic-strip font with BOLD black outline and slight 3D drop-shadow (POW/BAM style).',
            decor:'Add comic-book decorations: {DOODLE} PLUS small motion lines, sweat drops, sparkle stars, dotted thought bubbles, halftone shading dots.',
            style:'photorealistic face but reaction amplified to cartoon-comic intensity, SEA-viral sticker vibe, LOUD comedy energy perfect for WhatsApp group chat.' },
        'manga':      { label_id:'Manga BW',       label_en:'Manga BW',       label_ms:'Manga Hitam Putih',
            bg:'Background: stark black-and-white manga aesthetic with bold screentone halftone pattern and dramatic speed-lines emanating from subject.',
            text:'Add dramatic manga sound-effect text reading "{TEXT}" in chunky katakana-influenced font (DON, GASP, WHAM style), black with stark white outline.',
            decor:'Add manga decorations: {DOODLE}, in stark black ink with screentone shading, intensive speed-lines and impact-stars.',
            style:'photorealistic face with B&W manga-panel treatment, dramatic shounen-comedy aesthetic, anime-comic sticker vibe, intensely over-the-top.' },
        'vintage':    { label_id:'Komik Vintage',  label_en:'Vintage Comic',  label_ms:'Komik Vintage',
            bg:'Background: 1950s vintage newspaper-comic aesthetic with faded cream paper texture and sepia halftone, retro-Sunday-funnies vibe.',
            text:'Add vintage comic text reading "{TEXT}" in classic 50s comic-bubble font with dark sepia outline, retro-newsprint typography.',
            decor:'Add vintage decorations: {DOODLE}, in sepia-brown ink outline with retro motion lines and old-newspaper halftone dots.',
            style:'photorealistic face with vintage 50s newspaper-comic treatment, sepia-toned retro aesthetic, nostalgic Sunday-funnies sticker vibe.' },
        'neon':       { label_id:'Neon Reaksi',    label_en:'Neon Reaction',  label_ms:'Reaksi Neon',
            bg:'Background: dark purple or near-black background with vibrant neon glow accents (electric pink, cyan, lime green), nightclub-cyber vibe.',
            text:'Add bold neon text reading "{TEXT}" in vibrant neon pink or cyan with thick glow-halo effect, futuristic-bold reaction-font.',
            decor:'Add neon decorations: {DOODLE}, in glowing pink/cyan outline with electric-spark accents and small lightning bursts.',
            style:'photorealistic face with neon-glow accents on dark background, cyber-comedy aesthetic, viral-neon sticker vibe, loud nightclub energy.' }
    },
    'islami-pack': {
        'default':   { label_id:'Hijau Emas',     label_en:'Green Gold',     label_ms:'Hijau Emas',
            bg:'Background: elegant soft green to gold gradient (sage #D1FAE5 blending to honey #FCD34D), with very subtle Islamic geometric arabesque pattern overlay, warm respectful lighting.',
            text:'Add elegant text reading "{TEXT}" gracefully in negative space, in clean modern sans-serif or gentle calligraphy-inspired font, in deep emerald green or warm gold (respectful and dignified).',
            decor:'Add subtle Islamic decorations: {DOODLE}, in thin gold or sage outline (NO human/animal imagery \u2014 tasteful tradition).',
            style:'realistic photography with modest dignified composure (hijab/songkok/peci/baju kurung hint optional), respectful Islamic sticker aesthetic, premium and reverent.' },
        'marble':    { label_id:'Marmer Putih',   label_en:'White Marble',   label_ms:'Marmer Putih',
            bg:'Background: elegant white marble texture with subtle gold-vein streaks, luxury mosque-interior aesthetic, soft natural sunlight.',
            text:'Add elegant gold-foil calligraphy-style text reading "{TEXT}" in negative space, in thin gold-leaf font with subtle shimmer, premium calligraphic feel.',
            decor:'Add marble decorations: {DOODLE}, in thin gold-foil outline with arabesque flourishes and subtle geometric pattern.',
            style:'photorealistic person against luxury marble aesthetic, gold-foil accents, premium-mosque sticker vibe, refined and elegant Islamic feel.' },
        'ramadan':   { label_id:'Malam Ramadhan', label_en:'Ramadan Night',  label_ms:'Malam Ramadan',
            bg:'Background: dreamy Ramadan-night scene (deep midnight blue with stars and crescent moon, golden lantern glow), spiritually atmospheric.',
            text:'Add warm glowing text reading "{TEXT}" in gold or warm amber color with soft halo, elegant cursive Arabic-inspired font, calming spiritual feel.',
            decor:'Add Ramadan decorations: {DOODLE}, in golden outline with lantern silhouettes, stars, and crescent-moon accents \u2014 no human/animal imagery.',
            style:'photorealistic person against Ramadan-night dreamy backdrop, golden-lantern warmth, spiritually composed sticker aesthetic, magical iftar-evening feel.' },
        'sunset':    { label_id:'Senja Mekkah',   label_en:'Sunset Mecca',   label_ms:'Senja Makkah',
            bg:'Background: warm sunset-over-mosque atmospheric scene (orange-gold gradient sky with mosque silhouette hint or palm trees), golden-hour spiritual glow.',
            text:'Add warm cursive text reading "{TEXT}" in gold or rose-gold color, gentle calligraphic font with subtle warm glow.',
            decor:'Add sunset-Mecca decorations: {DOODLE}, in gold outline with palm silhouette, dome accent, and warm sun rays \u2014 no human/animal imagery.',
            style:'photorealistic person bathed in warm sunset-Mecca glow, golden-hour Islamic atmospheric aesthetic, pilgrimage-warmth sticker vibe.' }
    },
    'hari-besar-pack': {
        'default':   { label_id:'Confetti Meriah', label_en:'Confetti Festive', label_ms:'Confetti Meriah',
            bg:'Background: festive multicolor celebration with confetti drift, sparkle particles, and warm holiday glow.',
            text:'Add cheerful bold text reading "{TEXT}" prominently in the frame, in playful celebration font with slight 3D effect, in vibrant colors that pop against confetti.',
            decor:'Add festive decorations: {DOODLE}, in bright multicolor with motion and joy \u2014 confetti, sparkles, and small celebration icons scattered.',
            style:'realistic photography with celebratory festive vibe, warm joyful lighting, perfect for sharing as holiday/event sticker. Festive and shareable.' },
        'golden':    { label_id:'Emas Elegan',     label_en:'Golden Elegance', label_ms:'Emas Elegan',
            bg:'Background: luxurious deep burgundy or champagne background with gold-foil glitter particles, elegant gala-evening atmosphere.',
            text:'Add elegant gold-foil text reading "{TEXT}" in classy serif font (like wedding invitation), in metallic gold with subtle shimmer.',
            decor:'Add elegant decorations: {DOODLE}, in metallic gold outline with classy flourishes, champagne-bubble accents, and subtle ribbon scrolls.',
            style:'photorealistic person in elegant gala aesthetic, gold-foil luxury accents, formal-celebration sticker vibe, sophisticated event feel.' },
        'rustic':    { label_id:'Rustic Hangat',   label_en:'Rustic Warm',    label_ms:'Rustic Hangat',
            bg:'Background: warm rustic wooden table or burlap-textured background with warm string-lights bokeh, cozy farm-celebration atmosphere.',
            text:'Add warm chalkboard-style text reading "{TEXT}" in handwritten cursive, in cream or warm chalk-white color, with rustic wooden-sign vibe.',
            decor:'Add rustic decorations: {DOODLE}, in cream outline with pine-cone, dried-flower, twine, and warm-light-bulb icons.',
            style:'photorealistic person in cozy rustic celebration setting, warm string-light glow, farmhouse-celebration sticker vibe, hygge-warmth feel.' },
        'minimal':   { label_id:'Modern Minimal',  label_en:'Modern Minimal', label_ms:'Moden Minimal',
            bg:'Background: clean pastel-toned modern minimal background (soft sage, blush, or cream), tasteful contemporary celebration aesthetic.',
            text:'Add minimal thin sans-serif text reading "{TEXT}" in restrained typography (light gray or deep navy), modern-greeting-card style.',
            decor:'Add minimal decorations: {DOODLE}, in thin single-line outline with one-stroke icons (small confetti, single star, or thin balloon).',
            style:'photorealistic person in modern-minimal celebration aesthetic, contemporary greeting-card sticker vibe, sophisticated and timeless.' }
    },
    'sekolah-pack': {
        'default':     { label_id:'Buku Catatan',  label_en:'Notebook Paper', label_ms:'Buku Catatan',
            bg:'Background: notebook-paper texture (pale blue grid lines or lined ruled paper) or pastel sticky-note yellow/pink, academic atmosphere.',
            text:'Add hand-written student text reading "{TEXT}" naturally in frame, in casual marker/pen handwriting with imperfect strokes (NOT typed), in pen colors (blue, red, or pencil-gray).',
            decor:'Add school decorations: {DOODLE}, in thin marker outline academic-stationery style (pencils, books, pen scribbles).',
            style:'realistic photography with student-school energy, playful relatable sticker aesthetic for Gen-Z students, perfect for school group chat.' },
        'whiteboard':  { label_id:'Papan Tulis',   label_en:'Whiteboard',     label_ms:'Papan Putih',
            bg:'Background: school whiteboard with subtle marker-residue ghost-traces and bright fluorescent classroom lighting, classroom-vibe atmosphere.',
            text:'Add whiteboard-marker text reading "{TEXT}" in chunky marker font with slight smudge (red, blue, or black marker color), like written on board.',
            decor:'Add classroom decorations: {DOODLE}, in marker outline with eraser, marker, and notebook-doodle accents.',
            style:'photorealistic student in classroom-whiteboard aesthetic, marker-board-doodle sticker vibe, lesson-time playful feel.' },
        'library':     { label_id:'Perpus Vintage', label_en:'Library Vintage', label_ms:'Perpus Klasik',
            bg:'Background: cozy vintage library scene with warm-wood bookshelf blur and warm reading-lamp glow, scholarly-quiet atmosphere.',
            text:'Add typewriter-style text reading "{TEXT}" in classic serif font with slight ink-press unevenness, in dark sepia color.',
            decor:'Add library decorations: {DOODLE}, in sepia outline with stacked-book, vintage-pen, and bookmark accents.',
            style:'photorealistic student in scholarly vintage-library aesthetic, warm wood and lamp-glow, academic-classic sticker vibe.' },
        'locker':      { label_id:'Lorong Loker',  label_en:'Locker Hallway', label_ms:'Lorong Loker',
            bg:'Background: school-hallway scene with rows of pastel-colored lockers, slightly grunge teenage-school atmosphere, bright fluorescent overhead.',
            text:'Add sticker-graffiti text reading "{TEXT}" in punky marker font (like locker-graffiti), in bright pink, cyan, or bold black with slight sticker-paste edge.',
            decor:'Add hallway decorations: {DOODLE}, in marker outline with locker-sticker accents (mini-stickers, tape strips, school-flyer corners).',
            style:'photorealistic teen in school-hallway aesthetic, teen-movie sticker vibe, locker-graffiti energy, gen-Z high-school feel.' }
    },
    'foodie-pack': {
        'default':   { label_id:'Restoran Hangat', label_en:'Restaurant Warm', label_ms:'Restoran Hangat',
            bg:'Background: warm appetizing tones (cream, soft peach, mustard yellow, or warm restaurant-vibe brown), with subtle steam wisps and food-glow lighting.',
            text:'Add warm hand-written food-blogger text reading "{TEXT}" near the head, in casual handwritten font with friendly organic strokes, in deep appetizing color (warm brown, deep red, or paprika).',
            decor:'Add food decorations: {DOODLE}, in thin warm-brown or saffron outline with small food icons and steam swirls (SEA food iconography preferred).',
            style:'realistic photography with foodie-blogger aesthetic, warm appetizing lighting, mouthwatering relatable sticker vibe for food-loving SEA chat.' },
        'street':    { label_id:'Jajan Malam',     label_en:'Street Food Night', label_ms:'Jajan Malam',
            bg:'Background: vibrant night-market street-food scene with warm neon-signage glow (red, yellow, orange neon), hawker-stall steam and atmospheric night-market bustle.',
            text:'Add bold neon-style text reading "{TEXT}" in vibrant red or yellow color with soft glow halo, street-food-sign typography.',
            decor:'Add street-food decorations: {DOODLE}, in neon-glow outline with skewers, bowls, chili, and steam-swirl accents.',
            style:'photorealistic person in vibrant night-market street-food atmosphere, neon-glow appetite-inducing aesthetic, SEA-hawker sticker vibe.' },
        'cafe':      { label_id:'Cafe Aesthetic',  label_en:'Caf\u00E9 Aesthetic', label_ms:'Cafe Aesthetic',
            bg:'Background: aesthetic third-wave caf\u00E9 scene with warm-wood tabletop, soft window-light, latte-art and ceramic-mug elegance, hipster-caf\u00E9 atmosphere.',
            text:'Add elegant minimal caf\u00E9-menu text reading "{TEXT}" in thin modern sans-serif (like specialty-coffee-shop typography), in muted coffee-brown or olive color.',
            decor:'Add caf\u00E9 decorations: {DOODLE}, in thin coffee-brown outline with latte-art, croissant, ceramic-mug, and steam-swirl accents.',
            style:'photorealistic person in aesthetic third-wave-caf\u00E9 atmosphere, warm wood-and-window-light, instagram-caf\u00E9 sticker vibe.' },
        'home':      { label_id:'Dapur Rumah',     label_en:'Home Kitchen',   label_ms:'Dapur Rumah',
            bg:'Background: cozy home-kitchen scene with warm pastel-yellow walls, sun-flooded window, and homely-cooking warmth, family-meal atmosphere.',
            text:'Add cozy handwritten text reading "{TEXT}" in warm pastel-marker font (like recipe-card handwriting), in warm orange or terracotta color.',
            decor:'Add kitchen decorations: {DOODLE}, in warm-orange outline with apron, wooden-spoon, small-pot, and steam accents \u2014 homely.',
            style:'photorealistic person in cozy home-kitchen atmosphere, warm-yellow sunlight and recipe-card aesthetic, family-meal sticker vibe.' }
    }
};

// ============ GENERIC PRESET BUILDER ============
function buildPresetBatch(packId, selectedIds, lang, variantId) {
    const pack = templatePresets[packId];
    if (!pack) return [];
    const variants = PACK_VARIANTS[packId] || {};
    const v = variants[variantId] || variants['default'] || variants[Object.keys(variants)[0]];
    if (!v) return [];
    const [opener, label] = PACK_OPENERS[packId] || ['Render this person with the following expression', 'EXPRESSION'];

    return selectedIds.map(id => {
        const p = pack.presets[id];
        if (!p) return null;
        const text = p[`text_${lang}`] || p.text_id;
        return `${IDENTITY_PREAMBLE}

${opener}:
${label}: ${p.prompt}.

${v.bg}

${v.text.replace('{TEXT}', text)}

${v.decor.replace('{DOODLE}', p.doodle)}

Overall style: ${v.style} Do NOT make this a chibi or cartoon \u2014 keep it photorealistic with the real face from the reference photo.`;
    }).filter(Boolean);
}

// ============ TEMPLATE BUILDERS (dispatch) ============
const templateBuilders = {};
Object.keys(PACK_OPENERS).forEach(packId => {
    templateBuilders[packId] = (selectedIds, lang, variantId) => buildPresetBatch(packId, selectedIds, lang, variantId);
});

// ============ CUSTOM PACK PROMPT BUILDER ============
const VIBE_INSTRUCTIONS = {
    cream:   { bg:'plain cream-colored', textStyle:'casual hand-written doodle font with imperfect organic strokes', doodleStyle:'thin white outline hand-drawn doodles' },
    meme:    { bg:'bold solid yellow or vivid red', textStyle:'thick all-caps Impact-style meme font with strong black outline', doodleStyle:'bold cartoon outline with high-contrast black lines' },
    pastel:  { bg:'soft pastel gradient (pinks, lavenders, peach)', textStyle:'elegant cursive doodle font with thin organic strokes', doodleStyle:'soft white or pastel-tinted thin lines' },
    pink:    { bg:'soft romantic rose gradient (blush pink, peachy rose, warm cream)', textStyle:'casual cursive sweetheart handwriting font', doodleStyle:'thin pink/rose hand-drawn outline with sparkle accents' },
    pro:     { bg:'clean modern cool blue to soft white gradient', textStyle:'modern sans-serif BOLD typography (Inter/Poppins style), slate-gray color', doodleStyle:'minimalist line-art in thin slate-gray outline (tasteful, corporate)' },
    funny:   { bg:'warm yellow with subtle halftone dot pattern (comic newsprint)', textStyle:'chunky cartoon bubble font with thick BOLD black outline (POW/BAM comic style)', doodleStyle:'comic-book lines, motion bursts, halftone dots, exclamation accents' },
    islami:  { bg:'elegant soft green-to-gold gradient (sage #D1FAE5 blending to honey #FCD34D) with very subtle Islamic geometric arabesque pattern overlay', textStyle:'clean modern sans-serif or gentle calligraphy-inspired font with thin organic strokes, in deep emerald or warm gold color (dignified)', doodleStyle:'thin gold or sage outline geometric Islamic patterns (NO human/animal imagery), elegant crescent moon and star accents' },
    holiday: { bg:'festive multicolor celebration background with confetti drift, sparkle particles, and warm holiday glow', textStyle:'cheerful bold celebration font with slight 3D effect or warm color outline, in colors that pop against confetti background', doodleStyle:'bright multicolor confetti particles, sparkles, and small celebration icons (balloons, party hats, ribbons)' },
    school:  { bg:'notebook-paper texture or sticky-note style soft background (pale blue grid lines or pastel yellow/pink sticky-note)', textStyle:'casual marker/pen handwriting font with imperfect strokes (NOT typed), in playful pen colors like blue, red, or pencil-gray', doodleStyle:'thin marker outline academic stationery (pencils, books, stickers, pen scribbles)' },
    foodie:  { bg:'warm appetizing tones (cream, soft peach, mustard yellow, or warm restaurant-vibe brown) with subtle steam wisps and food-glow lighting', textStyle:'casual handwritten food-blogger font with friendly organic strokes, in deep appetizing colors like warm brown, deep red, or paprika-orange', doodleStyle:'thin warm-brown or saffron outline food icons and small steam swirls (SEA food iconography preferred)' },
    dark:    { bg:'bold dark mode background (deep navy or near-black) with subtle neon glow accents (electric cyan or vibrant magenta)', textStyle:'modern bold sans-serif font in glowing neon color (electric cyan or magenta) with subtle neon glow effect', doodleStyle:'neon-glow outline doodles in cyan or magenta, edgy cyberpunk-inspired accents' },
    retro:   { bg:'vintage sepia film grain background (warm tan, dusty cream, faded photograph tones) with subtle film grain texture and light leak hints', textStyle:'classic typewriter or retro serif font in faded brown or muted maroon, slightly worn aesthetic', doodleStyle:'thin sepia outline vintage decorations (film reel, old camera, retro stars, classic ribbon banner)' }
};

const VIBE_LANG_NAME = { id: 'Indonesian', en: 'English', ms: 'Malay' };

function buildCustomPackPrompts(slots, globalVibe, lang) {
    return slots
        .filter(s => s.expression && s.expression.trim())
        .map(slot => {
            const expression = slot.expression.trim();
            const userText = (slot.text || '').trim();

            let vibeInstr;
            if (globalVibe === 'auto') {
                vibeInstr = `Choose an appropriate visual vibe (background, text style, and doodle decoration style) based on the mood of the expression described above. Pick whichever aesthetic feels most natural for this expression \u2014 could be playful cream, bold meme, soft pastel, romantic pink, professional, or comic-funny.`;
            } else {
                const v = VIBE_INSTRUCTIONS[globalVibe];
                vibeInstr = `Use this visual vibe specifically \u2014 Background: ${v.bg}. Text style: ${v.textStyle}. Doodle style: ${v.doodleStyle}.`;
            }

            const textInstr = userText
                ? `Add text on the sticker reading exactly "${userText}" (preserve this text verbatim).`
                : `Add a SHORT contextual reaction text on the sticker in ${VIBE_LANG_NAME[lang]} language, 2 to 4 words maximum, casual sticker-style, matching the expression mood. The text should feel natural for ${VIBE_LANG_NAME[lang]} chat conversation.`;

            return `${IDENTITY_PREAMBLE}

Render this person with the following user-described expression:
EXPRESSION: ${expression}.

${vibeInstr}

${textInstr}

Add small doodle decorations matching the chosen vibe to enhance the sticker aesthetic.

Overall style: photorealistic photography of the person, sticker-pack aesthetic with subtle outline glow around the subject. Do NOT make this a chibi, cartoon, or anime illustration \u2014 keep the original face from the reference photo. Only the expression, pose, and decorations may change.`;
        });
}

// ============ GEMINI API ============
const apiKey = ""; // \u2190 Gemini Canvas auto-injects at runtime
const GEMINI_MODEL = 'gemini-2.5-flash-image-preview';
const MAX_RETRIES = 3;

async function generateSingleSticker(prompt) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`;
    const payload = {
        contents: [{
            parts: [
                { text: prompt },
                { inlineData: { mimeType: state.uploadedImageData.mimeType, data: state.uploadedImageData.base64 } }
            ]
        }],
        generationConfig: {
            responseModalities: ['TEXT', 'IMAGE'],
            imageConfig: { aspectRatio: state.selectedRatio }
        }
    };
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    if (!response.ok) {
        const status = response.status;
        const bodyText = await response.text().catch(() => '');
        const err = new Error(`HTTP_${status}`);
        err.status = status;
        err.body = bodyText;
        throw err;
    }
    const result = await response.json();
    const cand = result?.candidates?.[0];
    if (cand?.finishReason === 'SAFETY') {
        const err = new Error('SAFETY');
        err.safety = true;
        throw err;
    }
    const part = cand?.content?.parts?.find(p => p.inlineData);
    if (!part) throw new Error('NO_IMAGE');
    return `data:image/png;base64,${part.inlineData.data}`;
}

async function generateBatchWithRetry(prompts, exprIds, exprLabels, onCardUpdate) {
    const results = new Array(prompts.length).fill(null);

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
        const pendingIdx = [];
        for (let i = 0; i < results.length; i++) {
            if (!results[i] || results[i].error) pendingIdx.push(i);
        }
        if (pendingIdx.length === 0) break;

        const settled = await Promise.allSettled(
            pendingIdx.map(idx => generateSingleSticker(prompts[idx]))
        );

        const fulfilled = [];
        settled.forEach((s, k) => {
            const idx = pendingIdx[k];
            if (s.status === 'fulfilled') {
                fulfilled.push({ idx, dataUrl: s.value });
            } else {
                const err = s.reason || new Error('UNKNOWN');
                const isFinal = (attempt === MAX_RETRIES);
                results[idx] = isFinal ? { error: err, exprId: exprIds[idx], exprLabel: exprLabels[idx] } : null;
                onCardUpdate(idx, isFinal ? 'failed' : 'retrying', { error: err, attempt, exprLabel: exprLabels[idx] });
            }
        });

        // Convert successful data URLs to Blob URLs in parallel. This:
        // - lets iOS Web Share API package the file natively (saves to Photos)
        // - lets <a download> work reliably on Android Chrome / desktop
        // - releases big base64 strings from memory after URL.createObjectURL
        await Promise.all(fulfilled.map(async ({ idx, dataUrl }) => {
            let blob = null, url = dataUrl;
            try {
                blob = await dataUrlToBlob(dataUrl);
                url = URL.createObjectURL(blob);
            } catch (_) { /* keep dataUrl as fallback */ }
            results[idx] = {
                url, blob,
                filename: `sticker_${state.selectedTemplate}_${(exprIds[idx] || `c${idx}`).replace(/[^a-z0-9-]/gi, '_').toLowerCase()}_${idx + 1}.png`,
                exprId: exprIds[idx],
                exprLabel: exprLabels[idx]
            };
            onCardUpdate(idx, 'success', results[idx]);
        }));
    }
    return results;
}

// ============ EXPRESSION SECTION ============
const MAX_SELECTION = 10;

function renderExpressionsSection() {
    const title = document.getElementById('step3-title');
    const hint = document.getElementById('step3-hint');
    const body = document.getElementById('step3-body');
    const counterNum = document.getElementById('step3-counter-num');
    if (!title || !body) return;

    const isCustom = state.selectedTemplate === 'custom-pack';
    title.textContent = t(isCustom ? 'step3_title_custom' : 'step3_title_preset');
    hint.textContent = t(isCustom ? 'step3_hint_custom' : 'step3_hint_preset');

    if (isCustom) {
        renderCustomPackForm(body);
        const count = state.customSlots.filter(s => s.expression && s.expression.trim()).length;
        counterNum.textContent = count;
    } else {
        renderPresetGrid(body);
        counterNum.textContent = state.selectedExpressions.length;
    }
    updateGenerateButtonState();
}

function renderPresetGrid(container) {
    const tpl = templatePresets[state.selectedTemplate];
    if (!tpl || !tpl.presets) {
        container.innerHTML = `<p class="text-xs text-gray-400">No presets defined yet for this template.</p>`;
        return;
    }
    const lang = state.currentLang;
    const ids = Object.keys(tpl.presets);
    const max10 = state.selectedExpressions.length >= MAX_SELECTION;

    const variants = PACK_VARIANTS[state.selectedTemplate] || {};
    const variantKeys = Object.keys(variants);
    const variantDropdownHtml = variantKeys.length > 1 ? `
        <div class="mb-3">
            <label class="text-xs font-bold text-gray-700 block mb-1.5"><i class="fas fa-palette mr-1 text-purple-500"></i>${t('variant_label')}</label>
            <select id="variant-select" class="vibe-select">
                ${variantKeys.map(k => {
                    const v = variants[k];
                    const lbl = v[`label_${lang}`] || v.label_en || k;
                    return `<option value="${k}" ${state.selectedVariant === k ? 'selected' : ''}>${lbl}</option>`;
                }).join('')}
            </select>
        </div>
    ` : '';

    container.innerHTML = `
        ${variantDropdownHtml}
        <div id="preset-grid" class="grid grid-cols-2 gap-2"></div>
        <div class="mt-3 flex gap-2">
            <button type="button" id="select-all-btn" class="bulk-btn"><i class="fas fa-check-double mr-1"></i><span>${t('select_all')}</span></button>
            <button type="button" id="clear-btn" class="bulk-btn"><i class="fas fa-broom mr-1"></i><span>${t('clear')}</span></button>
        </div>
    `;

    const variantSelect = container.querySelector('#variant-select');
    if (variantSelect) {
        variantSelect.addEventListener('change', (e) => {
            state.selectedVariant = e.target.value;
        });
    }
    const grid = container.querySelector('#preset-grid');
    ids.forEach(id => {
        const p = tpl.presets[id];
        const isSel = state.selectedExpressions.includes(id);
        const lbl = p[`label_${lang}`] || p.label_id || id;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.preset = id;
        btn.className = 'expr-btn' + (isSel ? ' selected' : '');
        btn.disabled = !isSel && max10;
        btn.innerHTML = `<i class="fas ${p.icon}"></i><span>${lbl}</span>`;
        btn.addEventListener('click', () => togglePreset(id));
        grid.appendChild(btn);
    });
    container.querySelector('#select-all-btn').addEventListener('click', () => {
        state.selectedExpressions = ids.slice(0, MAX_SELECTION);
        renderExpressionsSection();
    });
    container.querySelector('#clear-btn').addEventListener('click', () => {
        state.selectedExpressions = [];
        renderExpressionsSection();
    });
}

function togglePreset(id) {
    const idx = state.selectedExpressions.indexOf(id);
    if (idx >= 0) {
        state.selectedExpressions.splice(idx, 1);
    } else {
        if (state.selectedExpressions.length >= MAX_SELECTION) return;
        state.selectedExpressions.push(id);
    }
    renderExpressionsSection();
}

const VIBE_OPTIONS = ['auto', 'cream', 'meme', 'pastel', 'pink', 'pro', 'funny', 'islami', 'holiday', 'school', 'foodie', 'dark', 'retro'];

// ============ GENERATION ORCHESTRATOR ============
function buildPromptsForCurrentSelection() {
    const lang = state.currentLang;
    if (state.selectedTemplate === 'custom-pack') {
        const validSlots = state.customSlots.filter(s => s.expression && s.expression.trim());
        const prompts = buildCustomPackPrompts(validSlots, state.customGlobalVibe, lang);
        const exprIds = validSlots.map((_, i) => `custom${i + 1}`);
        const exprLabels = validSlots.map((s, i) => {
            const ex = (s.expression || '').trim();
            return ex.length > 28 ? ex.slice(0, 28) + '\u2026' : ex || `Custom #${i + 1}`;
        });
        return { prompts, exprIds, exprLabels };
    }
    const builder = templateBuilders[state.selectedTemplate];
    if (!builder) return { prompts: [], exprIds: [], exprLabels: [] };
    const prompts = builder(state.selectedExpressions, lang, state.selectedVariant).filter(Boolean);
    const tpl = templatePresets[state.selectedTemplate];
    const exprIds = state.selectedExpressions.slice();
    const exprLabels = state.selectedExpressions.map(id => {
        const p = tpl && tpl.presets && tpl.presets[id];
        return p ? (p[`label_${lang}`] || p.label_id) : id;
    });
    return { prompts, exprIds, exprLabels };
}

function renderResultsPaneShells(prompts, exprLabels) {
    const grid = document.getElementById('results-grid');
    const empty = document.getElementById('results-empty');
    empty.classList.add('hidden');
    grid.classList.remove('hidden');
    grid.innerHTML = '';
    prompts.forEach((_, i) => {
        const card = document.createElement('div');
        card.className = 'result-card';
        card.id = `result-card-${i}`;
        const label = (exprLabels[i] || `#${i + 1}`).toString();
        card.innerHTML = `
            <div class="badge">${label}</div>
            <div class="spinner"></div>
        `;
        grid.appendChild(card);
    });
}

function updateResultCard(idx, kind, payload) {
    const card = document.getElementById(`result-card-${idx}`);
    if (!card) return;
    if (kind === 'success') {
        const lbl = (payload.exprLabel || '').toString().slice(0, 28);
        card.innerHTML = `
            <div class="badge">${lbl}</div>
            <img src="${payload.url}" alt="${lbl}">
            <div class="overlay">
                <button class="action-btn" data-action="preview" data-idx="${idx}">
                    <i class="fas fa-eye"></i><span>${t('preview')}</span>
                </button>
                <button class="action-btn primary" data-action="download" data-idx="${idx}">
                    <i class="fas fa-download"></i><span>${t('download')}</span>
                </button>
            </div>
        `;
    } else if (kind === 'retrying') {
        const sp = card.querySelector('.spinner');
        if (sp) sp.style.borderTopColor = '#F59E0B';
    } else if (kind === 'failed') {
        const safety = payload?.error?.safety;
        const msg = safety ? t('err_safety') : (payload?.error?.message || 'Error');
        const lbl = (payload.exprLabel || '').toString().slice(0, 28);
        card.innerHTML = `
            <div class="badge">${lbl}</div>
            <div class="failed-state">
                <i class="fas fa-circle-exclamation text-2xl"></i>
                <span class="text-xs font-semibold">${msg}</span>
                <button class="action-btn" data-action="retry" data-idx="${idx}">
                    <i class="fas fa-rotate-right"></i><span>${t('retry_card')}</span>
                </button>
            </div>
        `;
    }
}

// ============ DOWNLOAD UTILITIES (cross-device safe) ============
function isIOS() {
    const ua = navigator.userAgent || '';
    if (/iPad|iPhone|iPod/.test(ua)) return true;
    // iPadOS 13+ reports as MacIntel but is touch-capable
    return navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1;
}

async function dataUrlToBlob(dataUrl) {
    const res = await fetch(dataUrl);
    return await res.blob();
}

async function ensureBlob(img) {
    if (img && img.blob) return img.blob;
    if (img && typeof img.url === 'string') {
        try {
            img.blob = await (await fetch(img.url)).blob();
            return img.blob;
        } catch (_) { return null; }
    }
    return null;
}

function revokeImageUrl(img) {
    if (img && typeof img.url === 'string' && img.url.indexOf('blob:') === 0) {
        try { URL.revokeObjectURL(img.url); } catch (_) {}
    }
}

async function downloadSticker(idx, opts) {
    opts = opts || {};
    const img = state.generatedImages[idx];
    if (!img) return;
    const blob = await ensureBlob(img);
    if (!blob) { toast(t('err_generation'), 'error'); return; }

    // iOS: prefer Web Share API \u2014 user gets a native "Save Image" sheet
    if (!opts.skipShare && isIOS() && typeof navigator.canShare === 'function') {
        try {
            const file = new File([blob], img.filename, { type: blob.type || 'image/png' });
            if (navigator.canShare({ files: [file] })) {
                await navigator.share({ files: [file] });
                return;
            }
        } catch (e) {
            if (e && e.name === 'AbortError') return;  // user dismissed
            // any other error -> fall through to <a download>
        }
    }

    // Standard: blob URL + <a download> (desktop Chrome/Firefox/Edge, Android Chrome)
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = img.filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => { try { URL.revokeObjectURL(blobUrl); } catch (_) {} }, 4000);
}

async function downloadAll() {
    const items = state.generatedImages.map((img, i) => img ? i : null).filter(i => i !== null);
    if (items.length === 0) return;

    // iOS: try one multi-file share dialog (iOS 15+)
    if (isIOS() && typeof navigator.canShare === 'function') {
        try {
            const files = [];
            for (const i of items) {
                const im = state.generatedImages[i];
                const b = await ensureBlob(im);
                if (b) files.push(new File([b], im.filename, { type: b.type || 'image/png' }));
            }
            if (files.length && navigator.canShare({ files })) {
                await navigator.share({ files });
                toast(`\uD83D\uDCE5 ${files.length}`, 'success', 2500);
                return;
            }
        } catch (e) {
            if (e && e.name === 'AbortError') return;
            // fall through to sequential
        }
    }

    // Desktop / Android: sequential. iOS Safari needs ~1.2s gap to survive each tap.
    const delay = isIOS() ? 1200 : 500;
    for (let k = 0; k < items.length; k++) {
        setTimeout(() => { downloadSticker(items[k], { skipShare: true }); }, k * delay);
    }
    toast(`\uD83D\uDCE5 ${items.length}`, 'success', 2500);
}

function previewSticker(idx) {
    const img = state.generatedImages[idx];
    if (!img) return;
    const modal = document.createElement('div');
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.85);z-index:9998;display:flex;align-items:center;justify-content:center;padding:1rem;cursor:zoom-out;';
    modal.innerHTML = `<img src="${img.url}" style="max-width:90vw;max-height:90vh;border-radius:.75rem;box-shadow:0 20px 60px rgba(0,0,0,.5);">`;
    modal.addEventListener('click', () => modal.remove());
    document.body.appendChild(modal);
}

async function retrySingleCard(idx) {
    if (!state.uploadedImageData) return;
    const { prompts, exprIds, exprLabels } = buildPromptsForCurrentSelection();
    if (!prompts[idx]) return;
    const card = document.getElementById(`result-card-${idx}`);
    if (card) {
        const lbl = (exprLabels[idx] || '').toString().slice(0, 28);
        card.innerHTML = `<div class="badge">${lbl}</div><div class="spinner"></div>`;
    }
    try {
        const dataUrl = await generateSingleSticker(prompts[idx]);
        let blob = null, url = dataUrl;
        try {
            blob = await dataUrlToBlob(dataUrl);
            url = URL.createObjectURL(blob);
        } catch (_) { /* fallback to dataUrl */ }
        revokeImageUrl(state.generatedImages[idx]);
        state.generatedImages[idx] = {
            url, blob,
            filename: `sticker_${state.selectedTemplate}_${(exprIds[idx] || `c${idx}`).replace(/[^a-z0-9-]/gi,'_').toLowerCase()}_${idx + 1}.png`,
            exprId: exprIds[idx],
            exprLabel: exprLabels[idx]
        };
        updateResultCard(idx, 'success', state.generatedImages[idx]);
        document.getElementById('download-all-btn').classList.remove('hidden');
    } catch (err) {
        updateResultCard(idx, 'failed', { error: err, exprLabel: exprLabels[idx] });
        toast(err.safety ? t('err_safety') : t('err_generation'), 'error');
    }
}

async function handleGenerateClick() {
    if (!state.uploadedImageData) { toast(t('err_no_face'), 'error'); return; }
    const { prompts, exprIds, exprLabels } = buildPromptsForCurrentSelection();
    if (prompts.length === 0) { toast(t('err_no_expr'), 'error'); return; }

    state.isGenerating = true;
    if (Array.isArray(state.generatedImages)) state.generatedImages.forEach(revokeImageUrl);
    state.generatedImages = new Array(prompts.length).fill(null);
    updateGenerateButtonState();
    document.getElementById('download-all-btn').classList.add('hidden');
    renderResultsPaneShells(prompts, exprLabels);

    if (window.innerWidth < 1024) {
        document.getElementById('results-pane').scrollIntoView({ behavior: 'smooth' });
    }

    let detectedQuota = false;
    const results = await generateBatchWithRetry(
        prompts, exprIds, exprLabels,
        (idx, kind, payload) => {
            if (kind === 'failed' && payload?.error?.status === 429) detectedQuota = true;
            updateResultCard(idx, kind, payload);
        }
    );
    state.generatedImages = results.map(r => r && !r.error ? r : null);

    const successCount = state.generatedImages.filter(Boolean).length;
    state.isGenerating = false;
    updateGenerateButtonState();

    if (successCount === 0) {
        toast(detectedQuota ? t('err_quota') : t('err_all_failed'), 'error', 6000);
    } else if (successCount < prompts.length) {
        document.getElementById('download-all-btn').classList.remove('hidden');
        toast(`${successCount}/${prompts.length} \u2713`, 'info', 3500);
    } else {
        document.getElementById('download-all-btn').classList.remove('hidden');
        toast(`${successCount}/${prompts.length} \u2713`, 'success');
    }
}

function renderCustomPackForm(container) {
    // Ensure at least 1 empty slot for new users
    if (state.customSlots.length === 0) {
        state.customSlots.push({ expression: '', text: '' });
    }
    const html = `
        <div class="mb-3">
            <label class="text-xs font-bold text-gray-700 block mb-1.5">${t('custom_vibe_label')}</label>
            <select id="custom-vibe-select" class="vibe-select">
                ${VIBE_OPTIONS.map(v => `<option value="${v}" ${state.customGlobalVibe === v ? 'selected' : ''}>${t('custom_vibe_' + v)}</option>`).join('')}
            </select>
        </div>
        <div id="custom-slots-list" class="space-y-2.5"></div>
        <button type="button" id="custom-add-slot-btn" class="add-slot-btn mt-3" ${state.customSlots.length >= MAX_SELECTION ? 'disabled' : ''}>
            <span>${t('custom_add_slot')}</span>
        </button>
    `;
    container.innerHTML = html;

    container.querySelector('#custom-vibe-select').addEventListener('change', (e) => {
        state.customGlobalVibe = e.target.value;
    });

    const slotsList = container.querySelector('#custom-slots-list');
    state.customSlots.forEach((slot, i) => {
        const card = document.createElement('div');
        card.className = 'slot-card';
        const expressionVal = (slot.expression || '').replace(/</g, '&lt;');
        const textVal = (slot.text || '').replace(/"/g, '&quot;');
        card.innerHTML = `
            <div class="slot-header">
                <span class="slot-number">#${i + 1}</span>
                ${state.customSlots.length > 1 ? `<button type="button" class="slot-delete-btn" data-slot-idx="${i}"><i class="fas fa-times mr-0.5"></i>${t('custom_delete_slot')}</button>` : ''}
            </div>
            <div>
                <label class="text-[11px] font-semibold text-gray-600 block mb-1">${t('custom_expression_label')}</label>
                <textarea class="slot-textarea" data-slot-idx="${i}" data-slot-field="expression" placeholder="${t('custom_expression_ph')}">${expressionVal}</textarea>
            </div>
            <div>
                <label class="text-[11px] font-semibold text-gray-600 block mb-1">${t('custom_text_label')}</label>
                <input type="text" class="slot-input" data-slot-idx="${i}" data-slot-field="text" placeholder="${t('custom_text_ph')}" value="${textVal}">
            </div>
        `;
        slotsList.appendChild(card);
    });

    slotsList.querySelectorAll('[data-slot-field]').forEach(inp => {
        inp.addEventListener('input', (e) => {
            const idx = parseInt(e.target.dataset.slotIdx, 10);
            const field = e.target.dataset.slotField;
            if (Number.isFinite(idx) && state.customSlots[idx]) {
                state.customSlots[idx][field] = e.target.value;
                const cnt = state.customSlots.filter(s => s.expression && s.expression.trim()).length;
                document.getElementById('step3-counter-num').textContent = cnt;
                updateGenerateButtonState();
            }
        });
    });

    slotsList.querySelectorAll('.slot-delete-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const idx = parseInt(btn.dataset.slotIdx, 10);
            state.customSlots.splice(idx, 1);
            if (state.customSlots.length === 0) state.customSlots.push({ expression: '', text: '' });
            renderCustomPackForm(container);
            updateGenerateButtonState();
        });
    });

    container.querySelector('#custom-add-slot-btn').addEventListener('click', () => {
        if (state.customSlots.length >= MAX_SELECTION) return;
        state.customSlots.push({ expression: '', text: '' });
        renderCustomPackForm(container);
    });
}

// ============ UPLOAD ============
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;       // 10MB
const RESIZE_MAX_DIM = 1024;                     // largest side

async function readFileAsDataURL(file) {
    return new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(r.result);
        r.onerror = rej;
        r.readAsDataURL(file);
    });
}

async function convertHeicIfNeeded(file) {
    const name = (file.name || '').toLowerCase();
    if (!name.endsWith('.heic') && file.type !== 'image/heic') return file;
    if (typeof heic2any !== 'function') throw new Error('heic2any not loaded');
    const blob = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.92 });
    return new File([blob], name.replace(/\.heic$/i, '.jpg'), { type: 'image/jpeg' });
}

async function resizeImage(dataUrl, maxDim) {
    return new Promise((res, rej) => {
        const img = new Image();
        img.onload = () => {
            let { width, height } = img;
            if (Math.max(width, height) <= maxDim) return res({ dataUrl, width, height });
            const scale = maxDim / Math.max(width, height);
            width = Math.round(width * scale);
            height = Math.round(height * scale);
            const canvas = document.createElement('canvas');
            canvas.width = width; canvas.height = height;
            canvas.getContext('2d').drawImage(img, 0, 0, width, height);
            res({ dataUrl: canvas.toDataURL('image/jpeg', 0.92), width, height });
        };
        img.onerror = rej;
        img.src = dataUrl;
    });
}

function dataUrlToBase64(dataUrl) {
    const idx = dataUrl.indexOf(',');
    const meta = dataUrl.slice(0, idx);
    const base64 = dataUrl.slice(idx + 1);
    const mimeMatch = meta.match(/data:([^;]+);/);
    return { base64, mimeType: mimeMatch ? mimeMatch[1] : 'image/jpeg' };
}

async function handleUpload(file) {
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) { toast(t('err_filesize'), 'error'); return; }
    const placeholder = document.getElementById('upload-placeholder');
    const preview = document.getElementById('upload-preview');
    const removeBtn = document.getElementById('upload-remove-btn');
    try {
        placeholder.innerHTML = '<i class="fas fa-spinner fa-spin text-3xl text-purple-500"></i>';
        const converted = await convertHeicIfNeeded(file);
        const rawDataUrl = await readFileAsDataURL(converted);
        const { dataUrl } = await resizeImage(rawDataUrl, RESIZE_MAX_DIM);
        state.uploadedImageData = dataUrlToBase64(dataUrl);
        preview.src = dataUrl;
        preview.classList.remove('hidden');
        placeholder.classList.add('hidden');
        removeBtn.classList.remove('hidden');
        updateGenerateButtonState();
    } catch (err) {
        console.error('Upload failed:', err);
        toast(t('err_format'), 'error');
        resetUploadUI();
    }
}

function resetUploadUI() {
    state.uploadedImageData = null;
    const placeholder = document.getElementById('upload-placeholder');
    const preview = document.getElementById('upload-preview');
    const removeBtn = document.getElementById('upload-remove-btn');
    const input = document.getElementById('upload-input');
    placeholder.innerHTML = `
        <i class="fas fa-cloud-upload-alt text-3xl" style="color:#7C3AED;"></i>
        <span class="font-semibold text-sm" style="color:#5B21B6;" data-i18n="step1_cta">Klik</span>
        <span class="text-xs text-gray-500" data-i18n="step1_hint">Hint</span>`;
    placeholder.classList.remove('hidden');
    preview.classList.add('hidden');
    preview.src = '';
    removeBtn.classList.add('hidden');
    input.value = '';
    applyLanguage(state.currentLang);
    updateGenerateButtonState();
}

function updateGenerateButtonState() {
    const btn = document.getElementById('generate-btn');
    const txt = document.getElementById('generate-btn-text');
    if (!btn || !txt) return;
    const hasPhoto = !!state.uploadedImageData;
    const exprCount = state.selectedTemplate === 'custom-pack'
        ? state.customSlots.filter(s => s.expression && s.expression.trim()).length
        : state.selectedExpressions.length;
    const hasExpr = exprCount > 0;
    btn.disabled = state.isGenerating || !hasPhoto || !hasExpr;
    if (state.isGenerating) {
        txt.textContent = t('generating', { n: exprCount });
    } else {
        txt.textContent = t('generate_btn');
    }
}

// ============ TOAST UTILITY ============
function toast(message, type = 'info', duration = 4000) {
    const container = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    const icon = type === 'error' ? 'fa-circle-exclamation' : type === 'success' ? 'fa-circle-check' : 'fa-circle-info';
    el.innerHTML = `<i class="fas ${icon}"></i><span>${message}</span>`;
    el.addEventListener('click', () => el.remove());
    container.appendChild(el);
    setTimeout(() => el.remove(), duration);
}

// ============ AUTH HELPERS ============
function getOrCreateDeviceToken() {
    let tok = localStorage.getItem(LS_DEVICE_TOKEN_KEY);
    if (!tok) {
        tok = 'dev-' + Date.now().toString(36) + '-' +
              Math.random().toString(36).slice(2, 10) +
              Math.random().toString(36).slice(2, 10);
        try { localStorage.setItem(LS_DEVICE_TOKEN_KEY, tok); } catch (e) {}
    }
    return tok;
}

function loadStoredSession() {
    try {
        const raw = localStorage.getItem(LS_SESSION_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed && parsed.email) return parsed;
        return null;
    } catch (e) { return null; }
}

function saveSession(session) {
    try { localStorage.setItem(LS_SESSION_KEY, JSON.stringify(session)); } catch (e) {}
}

function clearSession() {
    try { localStorage.removeItem(LS_SESSION_KEY); } catch (e) {}
}

async function callBackend(action, params) {
    const url = new URL(BACKEND_URL);
    url.searchParams.set('action', action);
    url.searchParams.set('app_secret', APP_SECRET);
    if (params) {
        for (const k in params) {
            if (params[k] !== undefined && params[k] !== null) {
                url.searchParams.set(k, params[k]);
            }
        }
    }
    const response = await fetch(url.toString(), { method: 'GET', redirect: 'follow' });
    if (!response.ok) throw new Error('HTTP_' + response.status);
    return await response.json();
}

function showLoginOverlay() {
    document.getElementById('login-overlay').classList.remove('hidden');
    document.getElementById('logout-btn').classList.add('hidden');
    const emailInput = document.getElementById('login-email');
    if (emailInput) setTimeout(() => emailInput.focus(), 50);
}

function hideLoginOverlay() {
    document.getElementById('login-overlay').classList.add('hidden');
    document.getElementById('logout-btn').classList.remove('hidden');
}

function showLoginError(message) {
    const el = document.getElementById('login-error');
    el.textContent = message;
    el.classList.remove('hidden');
}

function clearLoginError() {
    document.getElementById('login-error').classList.add('hidden');
}

function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function handleLoginSubmit(emailRaw) {
    clearLoginError();
    const email = emailRaw.trim().toLowerCase();
    if (!isValidEmail(email)) {
        showLoginError(t('err_login_email_invalid'));
        return;
    }
    const btn = document.getElementById('login-submit-btn');
    const btnSpan = btn.querySelector('span');
    const originalLabel = btnSpan.textContent;
    btn.disabled = true;
    btnSpan.textContent = t('login_loading');
    try {
        const deviceToken = getOrCreateDeviceToken();
        const result = await callBackend('login', { email, token: deviceToken });
        if (result.status === 'SUKSES') {
            const session = { email: result.email || email, nama: result.nama || '' };
            saveSession(session);
            state.auth = session;
            hideLoginOverlay();
            initAppOnce();
            toast(t('login_welcome', { nama: session.nama || session.email.split('@')[0] }), 'success');
        } else {
            showLoginError(result.message || 'Login gagal');
        }
    } catch (err) {
        console.error('Login error:', err);
        showLoginError(t('err_login_network'));
    } finally {
        btn.disabled = false;
        btnSpan.textContent = originalLabel;
    }
}

async function handleLogoutClick() {
    if (!confirm(t('login_logout_confirm'))) return;
    const session = state.auth || loadStoredSession();
    if (session && session.email) {
        try {
            const deviceToken = getOrCreateDeviceToken();
            await callBackend('logout', { email: session.email, token: deviceToken });
        } catch (e) { /* fail-open: clear locally regardless */ }
    }
    clearSession();
    state.auth = null;
    showLoginOverlay();
}

async function verifyExistingSession(session) {
    try {
        const deviceToken = getOrCreateDeviceToken();
        const result = await callBackend('cek', { email: session.email, token: deviceToken });
        return result.status === 'VALID';
    } catch (e) {
        // Network fail \u2192 don't kick user; allow optimistic continue with cached session.
        // Backend will re-verify on next action.
        console.warn('Session check failed, allowing optimistic continue:', e);
        return true;
    }
}

let _appInitialized = false;
function initAppOnce() {
    if (_appInitialized) return;
    _appInitialized = true;
    renderTemplateGrid();
    renderExpressionsSection();
}

// ============ INIT ============
document.addEventListener('DOMContentLoaded', async () => {
    // Language switcher (works regardless of auth state)
    document.querySelectorAll('#lang-switcher .lang-pill').forEach(btn => {
        btn.addEventListener('click', () => applyLanguage(btn.dataset.lang));
    });
    applyLanguage('id');

    // Login form
    document.getElementById('login-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const email = document.getElementById('login-email').value;
        handleLoginSubmit(email);
    });

    // Logout button
    document.getElementById('logout-btn').addEventListener('click', handleLogoutClick);

    // Auth bootstrap: try to resume previous session
    const stored = loadStoredSession();
    if (stored && stored.email) {
        const valid = await verifyExistingSession(stored);
        if (valid) {
            state.auth = stored;
            hideLoginOverlay();
            initAppOnce();
        } else {
            clearSession();
            showLoginOverlay();
            toast(t('login_session_invalid'), 'error');
        }
    } else {
        showLoginOverlay();
    }

    // Upload wiring
    const uploadInput = document.getElementById('upload-input');
    const uploadRemoveBtn = document.getElementById('upload-remove-btn');
    uploadInput.addEventListener('change', (e) => handleUpload(e.target.files[0]));
    uploadRemoveBtn.addEventListener('click', resetUploadUI);

    // Ratio buttons
    document.querySelectorAll('#ratio-grid .ratio-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#ratio-grid .ratio-btn').forEach(b => b.classList.remove('selected'));
            btn.classList.add('selected');
            state.selectedRatio = btn.dataset.ratio;
        });
    });

    // Generate button + Download All
    document.getElementById('generate-btn').addEventListener('click', handleGenerateClick);
    document.getElementById('download-all-btn').addEventListener('click', downloadAll);

    // Results grid action delegation
    document.getElementById('results-grid').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        const action = btn.dataset.action;
        const idx = parseInt(btn.dataset.idx, 10);
        if (action === 'download') downloadSticker(idx);
        else if (action === 'preview') previewSticker(idx);
        else if (action === 'retry') retrySingleCard(idx);
    });

    console.log('[StickerPack Studio] Ready. Lang:', state.currentLang);
});

// Expose for debugging (delete in production)
window.__sp = { state, toast, applyLanguage, t };

})();
