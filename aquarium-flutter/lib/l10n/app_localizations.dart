import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'app_localizations_ar.dart';
import 'app_localizations_en.dart';
import 'app_localizations_ja.dart';
import 'app_localizations_zh.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AppLocalizations
/// returned by `AppLocalizations.of(context)`.
///
/// Applications need to include `AppLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'l10n/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AppLocalizations.localizationsDelegates,
///   supportedLocales: AppLocalizations.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the AppLocalizations.supportedLocales
/// property.
abstract class AppLocalizations {
  AppLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AppLocalizations of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations)!;
  }

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegate, GlobalCupertinoLocalizations.delegate,
  /// and GlobalWidgetsLocalizations.delegate.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('ar'),
    Locale('en'),
    Locale('ja'),
    Locale('zh'),
  ];

  /// No description provided for @appName.
  ///
  /// In zh, this message translates to:
  /// **'临水观鱼'**
  String get appName;

  /// No description provided for @tagline.
  ///
  /// In zh, this message translates to:
  /// **'把自然，放进口袋'**
  String get tagline;

  /// No description provided for @settings.
  ///
  /// In zh, this message translates to:
  /// **'设置'**
  String get settings;

  /// No description provided for @settingsTitle.
  ///
  /// In zh, this message translates to:
  /// **'让水境，更合心意。'**
  String get settingsTitle;

  /// No description provided for @settingsDescription.
  ///
  /// In zh, this message translates to:
  /// **'调整画面，或了解这一方小小的水境。'**
  String get settingsDescription;

  /// No description provided for @language.
  ///
  /// In zh, this message translates to:
  /// **'语言'**
  String get language;

  /// No description provided for @languageTitle.
  ///
  /// In zh, this message translates to:
  /// **'用熟悉的语言，亲近水境。'**
  String get languageTitle;

  /// No description provided for @languageDescription.
  ///
  /// In zh, this message translates to:
  /// **'选择后立即生效，语言偏好会保存在这台设备上。'**
  String get languageDescription;

  /// No description provided for @followSystem.
  ///
  /// In zh, this message translates to:
  /// **'跟随系统'**
  String get followSystem;

  /// No description provided for @systemLanguage.
  ///
  /// In zh, this message translates to:
  /// **'当前系统语言 · {language}'**
  String systemLanguage(String language);

  /// No description provided for @languageFallback.
  ///
  /// In zh, this message translates to:
  /// **'支持中文、English、日本語和 العربية，其他系统语言使用英语。'**
  String get languageFallback;

  /// No description provided for @languageSaveFailed.
  ///
  /// In zh, this message translates to:
  /// **'语言设置未能保存，请再试一次'**
  String get languageSaveFailed;

  /// No description provided for @saving.
  ///
  /// In zh, this message translates to:
  /// **'正在保存…'**
  String get saving;

  /// No description provided for @pictureSettings.
  ///
  /// In zh, this message translates to:
  /// **'画面调节'**
  String get pictureSettings;

  /// No description provided for @pictureSummary.
  ///
  /// In zh, this message translates to:
  /// **'画面细节 · {quality}'**
  String pictureSummary(String quality);

  /// No description provided for @pictureTitle.
  ///
  /// In zh, this message translates to:
  /// **'看见，水中的细节。'**
  String get pictureTitle;

  /// No description provided for @pictureDescription.
  ///
  /// In zh, this message translates to:
  /// **'找到清晰度与流畅度之间，舒服的平衡。'**
  String get pictureDescription;

  /// No description provided for @pictureDetail.
  ///
  /// In zh, this message translates to:
  /// **'画面细节'**
  String get pictureDetail;

  /// No description provided for @qualitySmooth.
  ///
  /// In zh, this message translates to:
  /// **'流畅'**
  String get qualitySmooth;

  /// No description provided for @qualitySmoothDescription.
  ///
  /// In zh, this message translates to:
  /// **'更省电，适合长时间陪伴'**
  String get qualitySmoothDescription;

  /// No description provided for @qualityBalanced.
  ///
  /// In zh, this message translates to:
  /// **'均衡'**
  String get qualityBalanced;

  /// No description provided for @qualityBalancedDescription.
  ///
  /// In zh, this message translates to:
  /// **'日常推荐，细节与流畅兼顾'**
  String get qualityBalancedDescription;

  /// No description provided for @qualityDetailed.
  ///
  /// In zh, this message translates to:
  /// **'细腻'**
  String get qualityDetailed;

  /// No description provided for @qualityDetailedDescription.
  ///
  /// In zh, this message translates to:
  /// **'提升渲染细节，电量消耗也会更高'**
  String get qualityDetailedDescription;

  /// No description provided for @pictureApplying.
  ///
  /// In zh, this message translates to:
  /// **'正在应用画面设置…'**
  String get pictureApplying;

  /// No description provided for @pictureApplied.
  ///
  /// In zh, this message translates to:
  /// **'选择后立即生效，返回鱼缸即可查看效果。'**
  String get pictureApplied;

  /// No description provided for @purchases.
  ///
  /// In zh, this message translates to:
  /// **'购买与恢复'**
  String get purchases;

  /// No description provided for @ownedItems.
  ///
  /// In zh, this message translates to:
  /// **'已解锁 {count} 项 · 永久使用'**
  String ownedItems(int count);

  /// No description provided for @purchasesTitle.
  ///
  /// In zh, this message translates to:
  /// **'把喜欢，留在水境。'**
  String get purchasesTitle;

  /// No description provided for @purchasesDescription.
  ///
  /// In zh, this message translates to:
  /// **'部分鱼类和场景免费开放，其余内容可单独购买并永久解锁。'**
  String get purchasesDescription;

  /// No description provided for @purchaseInstructions.
  ///
  /// In zh, this message translates to:
  /// **'在「管鱼儿」或「换场景」中查看喜欢的内容和当前价格。购买由 App Store 确认，无订阅、无自动续费。更换设备或重新安装后，使用相同 Apple 账户恢复购买。'**
  String get purchaseInstructions;

  /// No description provided for @fishSpecies.
  ///
  /// In zh, this message translates to:
  /// **'鱼种'**
  String get fishSpecies;

  /// No description provided for @sceneries.
  ///
  /// In zh, this message translates to:
  /// **'场景'**
  String get sceneries;

  /// No description provided for @about.
  ///
  /// In zh, this message translates to:
  /// **'关于'**
  String get about;

  /// No description provided for @aboutSummary.
  ///
  /// In zh, this message translates to:
  /// **'应用信息、隐私协议与反馈'**
  String get aboutSummary;

  /// No description provided for @informationUnavailable.
  ///
  /// In zh, this message translates to:
  /// **'应用信息暂未加载'**
  String get informationUnavailable;

  /// No description provided for @privacy.
  ///
  /// In zh, this message translates to:
  /// **'隐私协议'**
  String get privacy;

  /// No description provided for @privacySummary.
  ///
  /// In zh, this message translates to:
  /// **'了解信息的使用与保护'**
  String get privacySummary;

  /// No description provided for @privacyUpdated.
  ///
  /// In zh, this message translates to:
  /// **'更新日期：{date}'**
  String privacyUpdated(String date);

  /// No description provided for @feedbackEmail.
  ///
  /// In zh, this message translates to:
  /// **'反馈邮箱'**
  String get feedbackEmail;

  /// No description provided for @copyEmail.
  ///
  /// In zh, this message translates to:
  /// **'复制邮箱'**
  String get copyEmail;

  /// No description provided for @emailNotSet.
  ///
  /// In zh, this message translates to:
  /// **'反馈邮箱待设置'**
  String get emailNotSet;

  /// No description provided for @emailCopied.
  ///
  /// In zh, this message translates to:
  /// **'反馈邮箱已复制，可粘贴到邮件应用'**
  String get emailCopied;

  /// No description provided for @emailCopyFailed.
  ///
  /// In zh, this message translates to:
  /// **'复制未完成，请长按邮箱手动复制'**
  String get emailCopyFailed;

  /// No description provided for @appLogo.
  ///
  /// In zh, this message translates to:
  /// **'{name}应用 Logo'**
  String appLogo(String name);

  /// No description provided for @back.
  ///
  /// In zh, this message translates to:
  /// **'返回'**
  String get back;

  /// No description provided for @closeSelection.
  ///
  /// In zh, this message translates to:
  /// **'关闭选择'**
  String get closeSelection;

  /// No description provided for @purchaseHelp.
  ///
  /// In zh, this message translates to:
  /// **'单项购买，永久解锁。已购鱼种可重复添入，不按尾数收费。'**
  String get purchaseHelp;

  /// No description provided for @free.
  ///
  /// In zh, this message translates to:
  /// **'免费'**
  String get free;

  /// No description provided for @unlocked.
  ///
  /// In zh, this message translates to:
  /// **'已解锁'**
  String get unlocked;

  /// No description provided for @pendingApproval.
  ///
  /// In zh, this message translates to:
  /// **'待批准'**
  String get pendingApproval;

  /// No description provided for @purchaseRequired.
  ///
  /// In zh, this message translates to:
  /// **'需购买'**
  String get purchaseRequired;

  /// No description provided for @confirmingPurchase.
  ///
  /// In zh, this message translates to:
  /// **'正在确认购买…'**
  String get confirmingPurchase;

  /// No description provided for @buyInIos.
  ///
  /// In zh, this message translates to:
  /// **'请在 iOS 应用内购买'**
  String get buyInIos;

  /// No description provided for @awaitingApproval.
  ///
  /// In zh, this message translates to:
  /// **'等待购买批准'**
  String get awaitingApproval;

  /// No description provided for @loadingPrices.
  ///
  /// In zh, this message translates to:
  /// **'正在获取价格…'**
  String get loadingPrices;

  /// No description provided for @refreshPurchases.
  ///
  /// In zh, this message translates to:
  /// **'刷新购买信息'**
  String get refreshPurchases;

  /// No description provided for @unlockPrice.
  ///
  /// In zh, this message translates to:
  /// **'{price} · 永久解锁'**
  String unlockPrice(String price);

  /// No description provided for @restorePurchases.
  ///
  /// In zh, this message translates to:
  /// **'恢复购买'**
  String get restorePurchases;

  /// No description provided for @refreshing.
  ///
  /// In zh, this message translates to:
  /// **'正在刷新…'**
  String get refreshing;

  /// No description provided for @refreshPrices.
  ///
  /// In zh, this message translates to:
  /// **'刷新价格'**
  String get refreshPrices;

  /// No description provided for @fishCollectionTitle.
  ///
  /// In zh, this message translates to:
  /// **'遇见，下一尾欢喜。'**
  String get fishCollectionTitle;

  /// No description provided for @fishCollectionDescription.
  ///
  /// In zh, this message translates to:
  /// **'选择喜欢的鱼儿，确认后添入鱼缸。'**
  String get fishCollectionDescription;

  /// No description provided for @tankFull.
  ///
  /// In zh, this message translates to:
  /// **'鱼缸已住满 6 尾，仍可浏览鱼种'**
  String get tankFull;

  /// No description provided for @tankCount.
  ///
  /// In zh, this message translates to:
  /// **'鱼缸已有 {count} 尾 · 最多住下 6 尾'**
  String tankCount(int count);

  /// No description provided for @addSpecies.
  ///
  /// In zh, this message translates to:
  /// **'添入{name}'**
  String addSpecies(String name);

  /// No description provided for @sceneryCollectionTitle.
  ///
  /// In zh, this message translates to:
  /// **'换一方风景。'**
  String get sceneryCollectionTitle;

  /// No description provided for @sceneryCollectionDescription.
  ///
  /// In zh, this message translates to:
  /// **'选择喜欢的风景，确认后更换。'**
  String get sceneryCollectionDescription;

  /// No description provided for @currentScenery.
  ///
  /// In zh, this message translates to:
  /// **'这就是你当前的风景'**
  String get currentScenery;

  /// No description provided for @changeSceneryNote.
  ///
  /// In zh, this message translates to:
  /// **'确认后更换场景，保留鱼儿与光照'**
  String get changeSceneryNote;

  /// No description provided for @inUse.
  ///
  /// In zh, this message translates to:
  /// **'正在使用'**
  String get inUse;

  /// No description provided for @useScenery.
  ///
  /// In zh, this message translates to:
  /// **'使用此场景'**
  String get useScenery;

  /// No description provided for @garden.
  ///
  /// In zh, this message translates to:
  /// **'水草庭院'**
  String get garden;

  /// No description provided for @gardenDescription.
  ///
  /// In zh, this message translates to:
  /// **'青绿水草、沉木与开阔的浅砂水道'**
  String get gardenDescription;

  /// No description provided for @zen.
  ///
  /// In zh, this message translates to:
  /// **'荷影石庭'**
  String get zen;

  /// No description provided for @zenDescription.
  ///
  /// In zh, this message translates to:
  /// **'苔石红桥、石亭浮叶与暖金水色'**
  String get zenDescription;

  /// No description provided for @reef.
  ///
  /// In zh, this message translates to:
  /// **'砂影石灯'**
  String get reef;

  /// No description provided for @reefDescription.
  ///
  /// In zh, this message translates to:
  /// **'白砂黑石、苔覆石灯与清青水色'**
  String get reefDescription;

  /// No description provided for @ryukin.
  ///
  /// In zh, this message translates to:
  /// **'琉金'**
  String get ryukin;

  /// No description provided for @ryukinDescription.
  ///
  /// In zh, this message translates to:
  /// **'红白珠鳞，舒展如绢的双尾'**
  String get ryukinDescription;

  /// No description provided for @vermilion.
  ///
  /// In zh, this message translates to:
  /// **'朱砂'**
  String get vermilion;

  /// No description provided for @vermilionDescription.
  ///
  /// In zh, this message translates to:
  /// **'一抹暖橘，点亮水中的日常'**
  String get vermilionDescription;

  /// No description provided for @ink.
  ///
  /// In zh, this message translates to:
  /// **'墨金'**
  String get ink;

  /// No description provided for @inkDescription.
  ///
  /// In zh, this message translates to:
  /// **'墨色落金，自有安静的美'**
  String get inkDescription;

  /// No description provided for @angelfish.
  ///
  /// In zh, this message translates to:
  /// **'神仙鱼'**
  String get angelfish;

  /// No description provided for @angelfishDescription.
  ///
  /// In zh, this message translates to:
  /// **'银鳞墨纹，长鳍如水中的帆'**
  String get angelfishDescription;

  /// No description provided for @neon.
  ///
  /// In zh, this message translates to:
  /// **'霓虹灯鱼'**
  String get neon;

  /// No description provided for @neonDescription.
  ///
  /// In zh, this message translates to:
  /// **'一线蓝光，掠过朱红的轻影'**
  String get neonDescription;

  /// No description provided for @koi.
  ///
  /// In zh, this message translates to:
  /// **'锦鲤'**
  String get koi;

  /// No description provided for @koiDescription.
  ///
  /// In zh, this message translates to:
  /// **'红白落墨，修长身姿从容游弋'**
  String get koiDescription;

  /// No description provided for @glasscatfish.
  ///
  /// In zh, this message translates to:
  /// **'玻璃鲶'**
  String get glasscatfish;

  /// No description provided for @glasscatfishDescription.
  ///
  /// In zh, this message translates to:
  /// **'通透银骨，细须轻探水中的微光'**
  String get glasscatfishDescription;

  /// No description provided for @discus.
  ///
  /// In zh, this message translates to:
  /// **'蓝纹七彩'**
  String get discus;

  /// No description provided for @discusDescription.
  ///
  /// In zh, this message translates to:
  /// **'碧蓝迷纹，圆盘身姿与朱红眼眸'**
  String get discusDescription;

  /// No description provided for @exitImmersive.
  ///
  /// In zh, this message translates to:
  /// **'退出沉浸模式'**
  String get exitImmersive;

  /// No description provided for @switchDay.
  ///
  /// In zh, this message translates to:
  /// **'切换日光'**
  String get switchDay;

  /// No description provided for @switchNight.
  ///
  /// In zh, this message translates to:
  /// **'切换月色'**
  String get switchNight;

  /// No description provided for @soundOff.
  ///
  /// In zh, this message translates to:
  /// **'关闭水声'**
  String get soundOff;

  /// No description provided for @soundOn.
  ///
  /// In zh, this message translates to:
  /// **'打开水声'**
  String get soundOn;

  /// No description provided for @feedingHint.
  ///
  /// In zh, this message translates to:
  /// **'轻点水面，撒下一点鱼食'**
  String get feedingHint;

  /// No description provided for @feedCenter.
  ///
  /// In zh, this message translates to:
  /// **'直接投喂'**
  String get feedCenter;

  /// No description provided for @cancelFeeding.
  ///
  /// In zh, this message translates to:
  /// **'取消投喂'**
  String get cancelFeeding;

  /// No description provided for @aquariumCaption.
  ///
  /// In zh, this message translates to:
  /// **'{count} 尾鱼 · {light}'**
  String aquariumCaption(int count, String light);

  /// No description provided for @moonlight.
  ///
  /// In zh, this message translates to:
  /// **'月色轻柔'**
  String get moonlight;

  /// No description provided for @daylight.
  ///
  /// In zh, this message translates to:
  /// **'日光轻落'**
  String get daylight;

  /// No description provided for @frontView.
  ///
  /// In zh, this message translates to:
  /// **'正面'**
  String get frontView;

  /// No description provided for @sideView.
  ///
  /// In zh, this message translates to:
  /// **'侧面'**
  String get sideView;

  /// No description provided for @closeView.
  ///
  /// In zh, this message translates to:
  /// **'近看'**
  String get closeView;

  /// No description provided for @feeding.
  ///
  /// In zh, this message translates to:
  /// **'投喂中'**
  String get feeding;

  /// No description provided for @feed.
  ///
  /// In zh, this message translates to:
  /// **'投喂'**
  String get feed;

  /// No description provided for @addFish.
  ///
  /// In zh, this message translates to:
  /// **'添一尾'**
  String get addFish;

  /// No description provided for @fishManager.
  ///
  /// In zh, this message translates to:
  /// **'管鱼儿'**
  String get fishManager;

  /// No description provided for @myTank.
  ///
  /// In zh, this message translates to:
  /// **'缸中鱼儿'**
  String get myTank;

  /// No description provided for @emptyTank.
  ///
  /// In zh, this message translates to:
  /// **'缸里还没有鱼。去「添一尾」挑个新住客吧。'**
  String get emptyTank;

  /// No description provided for @removeNamed.
  ///
  /// In zh, this message translates to:
  /// **'移出 {name}'**
  String removeNamed(String name);

  /// No description provided for @removeHint.
  ///
  /// In zh, this message translates to:
  /// **'只移出这一尾。以后还可以把这个鱼种重新添入鱼缸。'**
  String get removeHint;

  /// No description provided for @removeAction.
  ///
  /// In zh, this message translates to:
  /// **'移出鱼缸'**
  String get removeAction;

  /// No description provided for @rosterSaveFailed.
  ///
  /// In zh, this message translates to:
  /// **'本次改动已生效，但未能保存到设备。'**
  String get rosterSaveFailed;

  /// No description provided for @changeScenery.
  ///
  /// In zh, this message translates to:
  /// **'换场景'**
  String get changeScenery;

  /// No description provided for @immersive.
  ///
  /// In zh, this message translates to:
  /// **'沉浸'**
  String get immersive;

  /// No description provided for @waking.
  ///
  /// In zh, this message translates to:
  /// **'临水观鱼，正在苏醒'**
  String get waking;

  /// No description provided for @loadingHint.
  ///
  /// In zh, this message translates to:
  /// **'给自己一点安静的时间'**
  String get loadingHint;

  /// No description provided for @openFailed.
  ///
  /// In zh, this message translates to:
  /// **'水境暂时未能打开'**
  String get openFailed;

  /// No description provided for @reopen.
  ///
  /// In zh, this message translates to:
  /// **'重新打开'**
  String get reopen;

  /// No description provided for @previewUnavailable.
  ///
  /// In zh, this message translates to:
  /// **'游动预览暂时不可用，已展示外形'**
  String get previewUnavailable;

  /// No description provided for @aquariumAccessibility.
  ///
  /// In zh, this message translates to:
  /// **'鱼儿在水草和砂石之间游动'**
  String get aquariumAccessibility;

  /// No description provided for @feedingNotice.
  ///
  /// In zh, this message translates to:
  /// **'鱼食慢慢落下，鱼儿正游过来'**
  String get feedingNotice;

  /// No description provided for @actionFailed.
  ///
  /// In zh, this message translates to:
  /// **'操作暂时未能完成，请再试一次'**
  String get actionFailed;

  /// No description provided for @sceneryLocked.
  ///
  /// In zh, this message translates to:
  /// **'请先购买并解锁此场景'**
  String get sceneryLocked;

  /// No description provided for @fishLocked.
  ///
  /// In zh, this message translates to:
  /// **'请先购买并解锁此鱼种'**
  String get fishLocked;

  /// No description provided for @loadFailed.
  ///
  /// In zh, this message translates to:
  /// **'水境未能加载，请重新打开。'**
  String get loadFailed;

  /// No description provided for @initializationFailed.
  ///
  /// In zh, this message translates to:
  /// **'水境未能完成初始化，请重新打开。'**
  String get initializationFailed;

  /// No description provided for @soundUnsupported.
  ///
  /// In zh, this message translates to:
  /// **'设备暂不支持水声'**
  String get soundUnsupported;

  /// No description provided for @purchaseConfirmed.
  ///
  /// In zh, this message translates to:
  /// **'购买已确认，内容已永久解锁'**
  String get purchaseConfirmed;

  /// No description provided for @accessUpdated.
  ///
  /// In zh, this message translates to:
  /// **'购买权益已更新，失效内容已锁定'**
  String get accessUpdated;

  /// No description provided for @buyOnDevice.
  ///
  /// In zh, this message translates to:
  /// **'请在 iPhone 或 iPad 的临水观鱼应用内购买'**
  String get buyOnDevice;

  /// No description provided for @storeConnectionFailed.
  ///
  /// In zh, this message translates to:
  /// **'商店暂时无法连接，已购内容仍可使用；请稍后刷新价格'**
  String get storeConnectionFailed;

  /// No description provided for @productsUnavailable.
  ///
  /// In zh, this message translates to:
  /// **'部分内容暂时无法购买，请稍后刷新；已购内容仍可使用'**
  String get productsUnavailable;

  /// No description provided for @purchaseStateUpdated.
  ///
  /// In zh, this message translates to:
  /// **'购买状态已更新'**
  String get purchaseStateUpdated;

  /// No description provided for @storeUnavailable.
  ///
  /// In zh, this message translates to:
  /// **'商店暂时不可用，请检查网络后重试'**
  String get storeUnavailable;

  /// No description provided for @purchaseUnlocked.
  ///
  /// In zh, this message translates to:
  /// **'已永久解锁，确认后即可使用'**
  String get purchaseUnlocked;

  /// No description provided for @purchaseVerifying.
  ///
  /// In zh, this message translates to:
  /// **'购买状态正在确认，请刷新后查看'**
  String get purchaseVerifying;

  /// No description provided for @purchaseCancelled.
  ///
  /// In zh, this message translates to:
  /// **'已取消购买'**
  String get purchaseCancelled;

  /// No description provided for @purchasePending.
  ///
  /// In zh, this message translates to:
  /// **'购买等待批准，批准后会自动解锁'**
  String get purchasePending;

  /// No description provided for @purchaseFailed.
  ///
  /// In zh, this message translates to:
  /// **'购买未完成，请稍后重试'**
  String get purchaseFailed;

  /// No description provided for @purchaseRetry.
  ///
  /// In zh, this message translates to:
  /// **'购买未完成，未解锁的内容可稍后重试或恢复购买'**
  String get purchaseRetry;

  /// No description provided for @restoreOnDevice.
  ///
  /// In zh, this message translates to:
  /// **'请在 iPhone 或 iPad 的临水观鱼应用内恢复购买'**
  String get restoreOnDevice;

  /// No description provided for @nothingToRestore.
  ///
  /// In zh, this message translates to:
  /// **'此 Apple 账户暂无可恢复的购买'**
  String get nothingToRestore;

  /// No description provided for @restoredItems.
  ///
  /// In zh, this message translates to:
  /// **'已恢复 {count} 项永久解锁内容'**
  String restoredItems(int count);

  /// No description provided for @restoreFailed.
  ///
  /// In zh, this message translates to:
  /// **'恢复未完成，请确认网络和 Apple 账户后重试'**
  String get restoreFailed;

  /// No description provided for @redSea.
  ///
  /// In zh, this message translates to:
  /// **'红海珊瑚'**
  String get redSea;

  /// No description provided for @redSeaDescription.
  ///
  /// In zh, this message translates to:
  /// **'玫瑰珊瑚与碧蓝海水，白砂留出宽阔泳道'**
  String get redSeaDescription;

  /// No description provided for @oasis.
  ///
  /// In zh, this message translates to:
  /// **'沙漠绿洲'**
  String get oasis;

  /// No description provided for @oasisDescription.
  ///
  /// In zh, this message translates to:
  /// **'暖色砂岩层叠，翡翠水色与静谧砂地'**
  String get oasisDescription;

  /// No description provided for @butterfly.
  ///
  /// In zh, this message translates to:
  /// **'红海蝶鱼'**
  String get butterfly;

  /// No description provided for @butterflyDescription.
  ///
  /// In zh, this message translates to:
  /// **'金黄体色与深色斜纹，红海蝶鱼的艺术化演绎'**
  String get butterflyDescription;

  /// No description provided for @anthias.
  ///
  /// In zh, this message translates to:
  /// **'琴尾花鲈'**
  String get anthias;

  /// No description provided for @anthiasDescription.
  ///
  /// In zh, this message translates to:
  /// **'橙金体色泛出紫色微光，珊瑚礁鱼的艺术化演绎'**
  String get anthiasDescription;
}

class _AppLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  Future<AppLocalizations> load(Locale locale) {
    return SynchronousFuture<AppLocalizations>(lookupAppLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['ar', 'en', 'ja', 'zh'].contains(locale.languageCode);

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

AppLocalizations lookupAppLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'ar':
      return AppLocalizationsAr();
    case 'en':
      return AppLocalizationsEn();
    case 'ja':
      return AppLocalizationsJa();
    case 'zh':
      return AppLocalizationsZh();
  }

  throw FlutterError(
    'AppLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
