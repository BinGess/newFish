// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Arabic (`ar`).
class AppLocalizationsAr extends AppLocalizations {
  AppLocalizationsAr([String locale = 'ar']) : super(locale);

  @override
  String get appName => 'سكينة الماء';

  @override
  String get tagline => 'لمسة من الطبيعة في جيبك';

  @override
  String get settings => 'الإعدادات';

  @override
  String get settingsTitle => 'اجعل هذا الحوض خاصًا بك.';

  @override
  String get settingsDescription =>
      'اضبط الصورة وتعرّف على عالمك المائي الصغير.';

  @override
  String get language => 'اللغة';

  @override
  String get languageTitle => 'استمتع بالحوض بلغتك.';

  @override
  String get languageDescription =>
      'تُطبّق التغييرات فورًا ويُحفظ اختيارك على هذا الجهاز.';

  @override
  String get followSystem => 'لغة النظام';

  @override
  String systemLanguage(String language) {
    return 'لغة النظام الحالية · $language';
  }

  @override
  String get languageFallback =>
      'يدعم العربية والصينية والإنجليزية واليابانية. تُستخدم الإنجليزية للغات الأخرى.';

  @override
  String get languageSaveFailed => 'تعذّر حفظ اللغة. حاول مرة أخرى.';

  @override
  String get saving => 'جارٍ الحفظ…';

  @override
  String get pictureSettings => 'إعدادات الصورة';

  @override
  String pictureSummary(String quality) {
    return 'تفاصيل الصورة · $quality';
  }

  @override
  String get pictureTitle => 'اكتشف التفاصيل تحت سطح الماء.';

  @override
  String get pictureDescription =>
      'اختر التوازن المناسب بين الوضوح وسلاسة الحركة.';

  @override
  String get pictureDetail => 'تفاصيل الصورة';

  @override
  String get qualitySmooth => 'سلسة';

  @override
  String get qualitySmoothDescription => 'استهلاك أقل للطاقة لمشاهدة أطول';

  @override
  String get qualityBalanced => 'متوازنة';

  @override
  String get qualityBalancedDescription =>
      'توازن مناسب بين التفاصيل وسلاسة الحركة';

  @override
  String get qualityDetailed => 'تفصيلية';

  @override
  String get qualityDetailedDescription => 'تفاصيل أكثر مع استهلاك أعلى للطاقة';

  @override
  String get pictureApplying => 'جارٍ تطبيق إعدادات الصورة…';

  @override
  String get pictureApplied =>
      'تُطبّق التغييرات فورًا. عُد إلى الحوض لمشاهدتها.';

  @override
  String get purchases => 'المشتريات والاستعادة';

  @override
  String ownedItems(int count) {
    return 'تم فتح $count من العناصر بشكل دائم';
  }

  @override
  String get purchasesTitle => 'احتفظ بما تحب.';

  @override
  String get purchasesDescription =>
      'تتضمن المجموعة أسماكًا ومشاهد مجانية. تتوفر العناصر الأخرى كمشتريات فردية دائمة.';

  @override
  String get purchaseInstructions =>
      'تصفّح المحتوى والأسعار الحالية في «أسماكي» أو «المشهد». يؤكد App Store المشتريات دون اشتراك أو تجديد تلقائي. استخدم حساب Apple نفسه لاستعادة المشتريات بعد إعادة التثبيت أو تغيير الجهاز.';

  @override
  String get fishSpecies => 'الأسماك';

  @override
  String get sceneries => 'المشاهد';

  @override
  String get about => 'حول التطبيق';

  @override
  String get aboutSummary => 'معلومات التطبيق والخصوصية والملاحظات';

  @override
  String get informationUnavailable => 'تعذّر تحميل معلومات التطبيق';

  @override
  String get privacy => 'سياسة الخصوصية';

  @override
  String get privacySummary => 'كيف تُستخدم معلوماتك وتُحمى';

  @override
  String privacyUpdated(String date) {
    return 'آخر تحديث: $date';
  }

  @override
  String get feedbackEmail => 'البريد الإلكتروني للملاحظات';

  @override
  String get copyEmail => 'نسخ البريد الإلكتروني';

  @override
  String get emailNotSet => 'لم يُحدّد بريد إلكتروني للملاحظات';

  @override
  String get emailCopied => 'تم نسخ البريد الإلكتروني. ألصقه في تطبيق البريد.';

  @override
  String get emailCopyFailed =>
      'تعذّر النسخ. اضغط مطولًا على البريد الإلكتروني لنسخه.';

  @override
  String appLogo(String name) {
    return 'شعار تطبيق $name';
  }

  @override
  String get back => 'رجوع';

  @override
  String get closeSelection => 'إغلاق الاختيار';

  @override
  String get purchaseHelp =>
      'اشترِ مرة واحدة لفتح المحتوى دائمًا. أضف الأسماك المشتراة مجددًا دون دفع مقابل كل سمكة.';

  @override
  String get free => 'مجاني';

  @override
  String get unlocked => 'مفتوح';

  @override
  String get pendingApproval => 'قيد الانتظار';

  @override
  String get purchaseRequired => 'شراء';

  @override
  String get confirmingPurchase => 'جارٍ تأكيد الشراء…';

  @override
  String get buyInIos => 'اشترِ من تطبيق iOS';

  @override
  String get awaitingApproval => 'بانتظار الموافقة على الشراء';

  @override
  String get loadingPrices => 'جارٍ تحميل الأسعار…';

  @override
  String get refreshPurchases => 'تحديث معلومات المشتريات';

  @override
  String unlockPrice(String price) {
    return '$price · فتح دائم';
  }

  @override
  String get restorePurchases => 'استعادة المشتريات';

  @override
  String get refreshing => 'جارٍ التحديث…';

  @override
  String get refreshPrices => 'تحديث الأسعار';

  @override
  String get fishCollectionTitle => 'تعرّف على رفيقك الصغير القادم.';

  @override
  String get fishCollectionDescription =>
      'اختر سمكة ثم أكّد لإضافتها إلى الحوض.';

  @override
  String get tankFull => 'يحتوي الحوض على 6 أسماك. يمكنك متابعة التصفّح.';

  @override
  String tankCount(int count) {
    return 'عدد الأسماك: $count · الحد الأقصى 6';
  }

  @override
  String addSpecies(String name) {
    return 'إضافة $name';
  }

  @override
  String get sceneryCollectionTitle => 'مشهد جديد للحوض.';

  @override
  String get sceneryCollectionDescription =>
      'اختر مشهدًا ثم أكّد للتبديل إليه.';

  @override
  String get currentScenery => 'هذا هو المشهد الحالي';

  @override
  String get changeSceneryNote => 'غيّر المشهد مع الاحتفاظ بالأسماك والإضاءة';

  @override
  String get inUse => 'قيد الاستخدام';

  @override
  String get useScenery => 'استخدام هذا المشهد';

  @override
  String get garden => 'حديقة مائية';

  @override
  String get gardenDescription => 'نباتات خضراء وأخشاب وممر من الرمال الفاتحة';

  @override
  String get zen => 'حديقة اللوتس الحجرية';

  @override
  String get zenDescription =>
      'صخور مكسوّة بالطحالب وجسر أحمر وأوراق عائمة في ماء ذهبي';

  @override
  String get reef => 'الفانوس الحجري';

  @override
  String get reefDescription =>
      'رمال بيضاء وصخور داكنة وفانوس مكسوّ بالطحالب في ماء أزرق صافٍ';

  @override
  String get ryukin => 'ريوكين';

  @override
  String get ryukinDescription => 'حراشف حمراء وبيضاء وذيل مزدوج انسيابي';

  @override
  String get vermilion => 'القرمزية';

  @override
  String get vermilionDescription => 'لمسة برتقالية دافئة تضيء يومك';

  @override
  String get ink => 'الحبر الذهبي';

  @override
  String get inkDescription => 'جمال هادئ بالأسود والذهبي';

  @override
  String get angelfish => 'سمكة الملاك';

  @override
  String get angelfishDescription => 'حراشف فضية وخطوط داكنة وزعانف كالأشرعة';

  @override
  String get neon => 'تترا النيون';

  @override
  String get neonDescription => 'خط أزرق لامع فوق ومضة حمراء';

  @override
  String get koi => 'كوي';

  @override
  String get koiDescription => 'ألوان حمراء وبيضاء وسوداء على جسم رشيق';

  @override
  String get glasscatfish => 'السلور الزجاجي';

  @override
  String get glasscatfishDescription =>
      'جسم فضي شفاف وشوارب دقيقة تستكشف الضوء';

  @override
  String get discus => 'الديسكس الأزرق';

  @override
  String get discusDescription => 'نقوش زرقاء وجسم دائري وعينان بلون الياقوت';

  @override
  String get exitImmersive => 'إنهاء العرض الغامر';

  @override
  String get switchDay => 'التبديل إلى ضوء النهار';

  @override
  String get switchNight => 'التبديل إلى ضوء القمر';

  @override
  String get soundOff => 'إيقاف صوت الماء';

  @override
  String get soundOn => 'تشغيل صوت الماء';

  @override
  String get feedingHint => 'المس الماء لنثر بعض الطعام';

  @override
  String get feedCenter => 'إطعام الآن';

  @override
  String get cancelFeeding => 'إلغاء الإطعام';

  @override
  String aquariumCaption(int count, String light) {
    return 'عدد الأسماك: $count · $light';
  }

  @override
  String get moonlight => 'ضوء قمر لطيف';

  @override
  String get daylight => 'ضوء نهار ناعم';

  @override
  String get frontView => 'أمامي';

  @override
  String get sideView => 'جانبي';

  @override
  String get closeView => 'قريب';

  @override
  String get feeding => 'جارٍ الإطعام';

  @override
  String get feed => 'إطعام';

  @override
  String get addFish => 'إضافة سمكة';

  @override
  String get fishManager => 'أسماكي';

  @override
  String get myTank => 'أسماك الحوض';

  @override
  String get emptyTank => 'الحوض فارغ. اختر «إضافة سمكة» للترحيب بسمكة جديدة.';

  @override
  String removeNamed(String name) {
    return 'إخراج $name';
  }

  @override
  String get removeHint =>
      'ستخرج هذه السمكة وحدها من الحوض. يمكنك إضافة سمكة من النوع نفسه لاحقًا.';

  @override
  String get removeAction => 'إخراج من الحوض';

  @override
  String get rosterSaveFailed =>
      'تم تطبيق التغيير ولكن تعذّر حفظه على هذا الجهاز.';

  @override
  String get changeScenery => 'المشهد';

  @override
  String get immersive => 'عرض غامر';

  @override
  String get waking => 'حوضك يستيقظ';

  @override
  String get loadingHint => 'امنح نفسك لحظة هدوء';

  @override
  String get openFailed => 'تعذّر فتح الحوض';

  @override
  String get reopen => 'حاول مجددًا';

  @override
  String get previewUnavailable =>
      'المعاينة المباشرة غير متاحة. تُعرض صورة السمكة.';

  @override
  String get aquariumAccessibility =>
      'أسماك تسبح بين النباتات المائية والرمال والصخور';

  @override
  String get feedingNotice => 'يتساقط الطعام برفق والأسماك تقترب منه.';

  @override
  String get actionFailed => 'تعذّر إكمال الإجراء. حاول مرة أخرى.';

  @override
  String get sceneryLocked => 'اشترِ هذا المشهد لفتحه أولًا';

  @override
  String get fishLocked => 'اشترِ هذه السمكة لفتحها أولًا';

  @override
  String get loadFailed => 'تعذّر تحميل الحوض. حاول مرة أخرى.';

  @override
  String get initializationFailed => 'تعذّر تشغيل الحوض. حاول مرة أخرى.';

  @override
  String get soundUnsupported => 'صوت الماء غير متاح على هذا الجهاز';

  @override
  String get purchaseConfirmed => 'تم تأكيد الشراء وفتح المحتوى بشكل دائم.';

  @override
  String get accessUpdated =>
      'تم تحديث صلاحيات المشتريات وقفل المحتوى غير المتاح.';

  @override
  String get buyOnDevice => 'اشترِ من تطبيق سكينة الماء على iPhone أو iPad';

  @override
  String get storeConnectionFailed =>
      'تعذّر الاتصال بالمتجر. يظل المحتوى المشترى متاحًا. حدّث الأسعار لاحقًا.';

  @override
  String get productsUnavailable =>
      'بعض العناصر غير متاحة للشراء حاليًا. حاول التحديث لاحقًا. يظل المحتوى المشترى متاحًا.';

  @override
  String get purchaseStateUpdated => 'تم تحديث حالة الشراء';

  @override
  String get storeUnavailable =>
      'المتجر غير متاح. تحقّق من الاتصال وحاول مجددًا.';

  @override
  String get purchaseUnlocked => 'تم الفتح بشكل دائم. أكّد لاستخدامه.';

  @override
  String get purchaseVerifying => 'جارٍ التحقّق من الشراء. حدّث لمعرفة حالته.';

  @override
  String get purchaseCancelled => 'تم إلغاء الشراء';

  @override
  String get purchasePending =>
      'الشراء بانتظار الموافقة. سيُفتح المحتوى تلقائيًا بعد الموافقة.';

  @override
  String get purchaseFailed => 'لم يكتمل الشراء. حاول لاحقًا.';

  @override
  String get purchaseRetry =>
      'لم يكتمل الشراء. حاول لاحقًا أو استعد المشتريات للمحتوى المقفل.';

  @override
  String get restoreOnDevice =>
      'استعد المشتريات من تطبيق سكينة الماء على iPhone أو iPad';

  @override
  String get nothingToRestore => 'لا توجد مشتريات لاستعادتها لحساب Apple هذا';

  @override
  String restoredItems(int count) {
    return 'تمت استعادة $count من العناصر المفتوحة دائمًا';
  }

  @override
  String get restoreFailed =>
      'لم تكتمل الاستعادة. تحقّق من الاتصال وحساب Apple ثم حاول مجددًا.';

  @override
  String get redSea => 'مرجان البحر الأحمر';

  @override
  String get redSeaDescription => 'مرجان وردي ومياه فيروزية فوق رمال فاتحة';

  @override
  String get oasis => 'واحة الصحراء';

  @override
  String get oasisDescription => 'صخور رملية دافئة ومياه زمردية هادئة';

  @override
  String get butterfly => 'سمكة فراشة البحر الأحمر';

  @override
  String get butterflyDescription =>
      'تصوّر فني لسمكة فراشة ذهبية بخطوط مائلة داكنة';

  @override
  String get anthias => 'أنثياس ذيل القيثارة';

  @override
  String get anthiasDescription =>
      'تصوّر فني لسمكة مرجانية برتقالية بلمعة بنفسجية';
}
