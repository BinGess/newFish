// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Chinese (`zh`).
class AppLocalizationsZh extends AppLocalizations {
  AppLocalizationsZh([String locale = 'zh']) : super(locale);

  @override
  String get appName => '临水观鱼';

  @override
  String get tagline => '把自然，放进口袋';

  @override
  String get settings => '设置';

  @override
  String get settingsTitle => '让水境，更合心意。';

  @override
  String get settingsDescription => '调整画面，或了解这一方小小的水境。';

  @override
  String get language => '语言';

  @override
  String get languageTitle => '用熟悉的语言，亲近水境。';

  @override
  String get languageDescription => '选择后立即生效，语言偏好会保存在这台设备上。';

  @override
  String get followSystem => '跟随系统';

  @override
  String systemLanguage(String language) {
    return '当前系统语言 · $language';
  }

  @override
  String get languageFallback => '支持中文、English、日本語和 العربية，其他系统语言使用英语。';

  @override
  String get languageSaveFailed => '语言设置未能保存，请再试一次';

  @override
  String get saving => '正在保存…';

  @override
  String get pictureSettings => '画面调节';

  @override
  String pictureSummary(String quality) {
    return '画面细节 · $quality';
  }

  @override
  String get pictureTitle => '看见，水中的细节。';

  @override
  String get pictureDescription => '找到清晰度与流畅度之间，舒服的平衡。';

  @override
  String get pictureDetail => '画面细节';

  @override
  String get qualitySmooth => '流畅';

  @override
  String get qualitySmoothDescription => '更省电，适合长时间陪伴';

  @override
  String get qualityBalanced => '均衡';

  @override
  String get qualityBalancedDescription => '日常推荐，细节与流畅兼顾';

  @override
  String get qualityDetailed => '细腻';

  @override
  String get qualityDetailedDescription => '提升渲染细节，电量消耗也会更高';

  @override
  String get pictureApplying => '正在应用画面设置…';

  @override
  String get pictureApplied => '选择后立即生效，返回鱼缸即可查看效果。';

  @override
  String get purchases => '购买与恢复';

  @override
  String ownedItems(int count) {
    return '已解锁 $count 项 · 永久使用';
  }

  @override
  String get purchasesTitle => '把喜欢，留在水境。';

  @override
  String get purchasesDescription => '部分鱼类和场景免费开放，其余内容可单独购买并永久解锁。';

  @override
  String get purchaseInstructions =>
      '在「管鱼儿」或「换场景」中查看喜欢的内容和当前价格。购买由 App Store 确认，无订阅、无自动续费。更换设备或重新安装后，使用相同 Apple 账户恢复购买。';

  @override
  String get fishSpecies => '鱼种';

  @override
  String get sceneries => '场景';

  @override
  String get about => '关于';

  @override
  String get aboutSummary => '应用信息、隐私协议与反馈';

  @override
  String get informationUnavailable => '应用信息暂未加载';

  @override
  String get privacy => '隐私协议';

  @override
  String get privacySummary => '了解信息的使用与保护';

  @override
  String privacyUpdated(String date) {
    return '更新日期：$date';
  }

  @override
  String get feedbackEmail => '反馈邮箱';

  @override
  String get copyEmail => '复制邮箱';

  @override
  String get emailNotSet => '反馈邮箱待设置';

  @override
  String get emailCopied => '反馈邮箱已复制，可粘贴到邮件应用';

  @override
  String get emailCopyFailed => '复制未完成，请长按邮箱手动复制';

  @override
  String appLogo(String name) {
    return '$name应用 Logo';
  }

  @override
  String get back => '返回';

  @override
  String get closeSelection => '关闭选择';

  @override
  String get purchaseHelp => '单项购买，永久解锁。已购鱼种可重复添入，不按尾数收费。';

  @override
  String get free => '免费';

  @override
  String get unlocked => '已解锁';

  @override
  String get pendingApproval => '待批准';

  @override
  String get purchaseRequired => '需购买';

  @override
  String get confirmingPurchase => '正在确认购买…';

  @override
  String get buyInIos => '请在 iOS 应用内购买';

  @override
  String get awaitingApproval => '等待购买批准';

  @override
  String get loadingPrices => '正在获取价格…';

  @override
  String get refreshPurchases => '刷新购买信息';

  @override
  String unlockPrice(String price) {
    return '$price · 永久解锁';
  }

  @override
  String get restorePurchases => '恢复购买';

  @override
  String get refreshing => '正在刷新…';

  @override
  String get refreshPrices => '刷新价格';

  @override
  String get fishCollectionTitle => '遇见，下一尾欢喜。';

  @override
  String get fishCollectionDescription => '选择喜欢的鱼儿，确认后添入鱼缸。';

  @override
  String get tankFull => '鱼缸已住满 6 尾，仍可浏览鱼种';

  @override
  String tankCount(int count) {
    return '鱼缸已有 $count 尾 · 最多住下 6 尾';
  }

  @override
  String addSpecies(String name) {
    return '添入$name';
  }

  @override
  String get sceneryCollectionTitle => '换一方风景。';

  @override
  String get sceneryCollectionDescription => '选择喜欢的风景，确认后更换。';

  @override
  String get currentScenery => '这就是你当前的风景';

  @override
  String get changeSceneryNote => '确认后更换场景，保留鱼儿与光照';

  @override
  String get inUse => '正在使用';

  @override
  String get useScenery => '使用此场景';

  @override
  String get garden => '水草庭院';

  @override
  String get gardenDescription => '青绿水草、沉木与开阔的浅砂水道';

  @override
  String get zen => '荷影石庭';

  @override
  String get zenDescription => '苔石红桥、石亭浮叶与暖金水色';

  @override
  String get reef => '砂影石灯';

  @override
  String get reefDescription => '白砂黑石、苔覆石灯与清青水色';

  @override
  String get ryukin => '琉金';

  @override
  String get ryukinDescription => '红白珠鳞，舒展如绢的双尾';

  @override
  String get vermilion => '朱砂';

  @override
  String get vermilionDescription => '一抹暖橘，点亮水中的日常';

  @override
  String get ink => '墨金';

  @override
  String get inkDescription => '墨色落金，自有安静的美';

  @override
  String get angelfish => '神仙鱼';

  @override
  String get angelfishDescription => '银鳞墨纹，长鳍如水中的帆';

  @override
  String get neon => '霓虹灯鱼';

  @override
  String get neonDescription => '一线蓝光，掠过朱红的轻影';

  @override
  String get koi => '锦鲤';

  @override
  String get koiDescription => '红白落墨，修长身姿从容游弋';

  @override
  String get glasscatfish => '玻璃鲶';

  @override
  String get glasscatfishDescription => '通透银骨，细须轻探水中的微光';

  @override
  String get discus => '蓝纹七彩';

  @override
  String get discusDescription => '碧蓝迷纹，圆盘身姿与朱红眼眸';

  @override
  String get exitImmersive => '退出沉浸模式';

  @override
  String get switchDay => '切换日光';

  @override
  String get switchNight => '切换月色';

  @override
  String get soundOff => '关闭水声';

  @override
  String get soundOn => '打开水声';

  @override
  String get feedingHint => '轻点水面，撒下一点鱼食';

  @override
  String get feedCenter => '直接投喂';

  @override
  String get cancelFeeding => '取消投喂';

  @override
  String aquariumCaption(int count, String light) {
    return '$count 尾鱼 · $light';
  }

  @override
  String get moonlight => '月色轻柔';

  @override
  String get daylight => '日光轻落';

  @override
  String get frontView => '正面';

  @override
  String get sideView => '侧面';

  @override
  String get closeView => '近看';

  @override
  String get feeding => '投喂中';

  @override
  String get feed => '投喂';

  @override
  String get addFish => '添一尾';

  @override
  String get fishManager => '管鱼儿';

  @override
  String get myTank => '缸中鱼儿';

  @override
  String get emptyTank => '缸里还没有鱼。去「添一尾」挑个新住客吧。';

  @override
  String removeNamed(String name) {
    return '移出 $name';
  }

  @override
  String get removeHint => '只移出这一尾。以后还可以把这个鱼种重新添入鱼缸。';

  @override
  String get removeAction => '移出鱼缸';

  @override
  String get rosterSaveFailed => '本次改动已生效，但未能保存到设备。';

  @override
  String get changeScenery => '换场景';

  @override
  String get immersive => '沉浸';

  @override
  String get waking => '临水观鱼，正在苏醒';

  @override
  String get loadingHint => '给自己一点安静的时间';

  @override
  String get openFailed => '水境暂时未能打开';

  @override
  String get reopen => '重新打开';

  @override
  String get previewUnavailable => '游动预览暂时不可用，已展示外形';

  @override
  String get aquariumAccessibility => '鱼儿在水草和砂石之间游动';

  @override
  String get feedingNotice => '鱼食慢慢落下，鱼儿正游过来';

  @override
  String get actionFailed => '操作暂时未能完成，请再试一次';

  @override
  String get sceneryLocked => '请先购买并解锁此场景';

  @override
  String get fishLocked => '请先购买并解锁此鱼种';

  @override
  String get loadFailed => '水境未能加载，请重新打开。';

  @override
  String get initializationFailed => '水境未能完成初始化，请重新打开。';

  @override
  String get soundUnsupported => '设备暂不支持水声';

  @override
  String get purchaseConfirmed => '购买已确认，内容已永久解锁';

  @override
  String get accessUpdated => '购买权益已更新，失效内容已锁定';

  @override
  String get buyOnDevice => '请在 iPhone 或 iPad 的临水观鱼应用内购买';

  @override
  String get storeConnectionFailed => '商店暂时无法连接，已购内容仍可使用；请稍后刷新价格';

  @override
  String get productsUnavailable => '部分内容暂时无法购买，请稍后刷新；已购内容仍可使用';

  @override
  String get purchaseStateUpdated => '购买状态已更新';

  @override
  String get storeUnavailable => '商店暂时不可用，请检查网络后重试';

  @override
  String get purchaseUnlocked => '已永久解锁，确认后即可使用';

  @override
  String get purchaseVerifying => '购买状态正在确认，请刷新后查看';

  @override
  String get purchaseCancelled => '已取消购买';

  @override
  String get purchasePending => '购买等待批准，批准后会自动解锁';

  @override
  String get purchaseFailed => '购买未完成，请稍后重试';

  @override
  String get purchaseRetry => '购买未完成，未解锁的内容可稍后重试或恢复购买';

  @override
  String get restoreOnDevice => '请在 iPhone 或 iPad 的临水观鱼应用内恢复购买';

  @override
  String get nothingToRestore => '此 Apple 账户暂无可恢复的购买';

  @override
  String restoredItems(int count) {
    return '已恢复 $count 项永久解锁内容';
  }

  @override
  String get restoreFailed => '恢复未完成，请确认网络和 Apple 账户后重试';

  @override
  String get redSea => '红海珊瑚';

  @override
  String get redSeaDescription => '玫瑰珊瑚与碧蓝海水，白砂留出宽阔泳道';

  @override
  String get oasis => '沙漠绿洲';

  @override
  String get oasisDescription => '暖色砂岩层叠，翡翠水色与静谧砂地';

  @override
  String get butterfly => '红海蝶鱼';

  @override
  String get butterflyDescription => '金黄体色与深色斜纹，红海蝶鱼的艺术化演绎';

  @override
  String get anthias => '琴尾花鲈';

  @override
  String get anthiasDescription => '橙金体色泛出紫色微光，珊瑚礁鱼的艺术化演绎';
}
