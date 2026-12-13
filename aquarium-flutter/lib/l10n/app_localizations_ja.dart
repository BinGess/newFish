// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Japanese (`ja`).
class AppLocalizationsJa extends AppLocalizations {
  AppLocalizationsJa([String locale = 'ja']) : super(locale);

  @override
  String get appName => '临水观鱼';

  @override
  String get tagline => 'ポケットに、小さな自然を';

  @override
  String get settings => '設定';

  @override
  String get settingsTitle => '水景を、あなた好みに。';

  @override
  String get settingsDescription => '画面を調整したり、この小さな水の世界について知ることができます。';

  @override
  String get language => '言語';

  @override
  String get languageTitle => 'なじみのある言葉で、水景を。';

  @override
  String get languageDescription => '変更はすぐに反映され、この端末に保存されます。';

  @override
  String get followSystem => 'システムに合わせる';

  @override
  String systemLanguage(String language) {
    return '現在のシステム言語 · $language';
  }

  @override
  String get languageFallback =>
      '中文、English、日本語、العربية に対応しています。その他の言語では英語を使用します。';

  @override
  String get languageSaveFailed => '言語設定を保存できませんでした。もう一度お試しください。';

  @override
  String get saving => '保存中…';

  @override
  String get pictureSettings => '画面調整';

  @override
  String pictureSummary(String quality) {
    return '画面の細かさ · $quality';
  }

  @override
  String get pictureTitle => '水の中の細部まで。';

  @override
  String get pictureDescription => '鮮明さとなめらかさの、心地よいバランスを見つけましょう。';

  @override
  String get pictureDetail => '画面の細かさ';

  @override
  String get qualitySmooth => 'なめらか';

  @override
  String get qualitySmoothDescription => '消費電力を抑えて、長く楽しめます';

  @override
  String get qualityBalanced => 'バランス';

  @override
  String get qualityBalancedDescription => '細部となめらかさを両立する、おすすめの設定';

  @override
  String get qualityDetailed => '高精細';

  @override
  String get qualityDetailedDescription => '細部をより美しく描画しますが、消費電力が増えます';

  @override
  String get pictureApplying => '画面設定を適用中…';

  @override
  String get pictureApplied => '変更はすぐに反映されます。水槽に戻ってご覧ください。';

  @override
  String get purchases => '購入と復元';

  @override
  String ownedItems(int count) {
    return '$count 項目を永久に解放済み';
  }

  @override
  String get purchasesTitle => 'お気に入りを、水景に。';

  @override
  String get purchasesDescription =>
      '無料の魚と風景をご用意しています。その他のコンテンツは個別に購入して永久に利用できます。';

  @override
  String get purchaseInstructions =>
      '「魚の管理」や「風景」で内容と現在の価格を確認できます。購入は App Store で確定され、サブスクリプションや自動更新はありません。端末の変更や再インストール後は、同じ Apple Account で購入を復元してください。';

  @override
  String get fishSpecies => '魚の種類';

  @override
  String get sceneries => '風景';

  @override
  String get about => 'このアプリについて';

  @override
  String get aboutSummary => 'アプリ情報・プライバシー・お問い合わせ';

  @override
  String get informationUnavailable => 'アプリ情報を読み込めませんでした';

  @override
  String get privacy => 'プライバシーポリシー';

  @override
  String get privacySummary => '情報の利用と保護について';

  @override
  String privacyUpdated(String date) {
    return '更新日：$date';
  }

  @override
  String get feedbackEmail => 'お問い合わせメール';

  @override
  String get copyEmail => 'メールアドレスをコピー';

  @override
  String get emailNotSet => 'お問い合わせ先は未設定です';

  @override
  String get emailCopied => 'コピーしました。メールアプリに貼り付けてください。';

  @override
  String get emailCopyFailed => 'コピーできませんでした。メールアドレスを長押ししてコピーしてください。';

  @override
  String appLogo(String name) {
    return '$name のアプリロゴ';
  }

  @override
  String get back => '戻る';

  @override
  String get closeSelection => '選択を閉じる';

  @override
  String get purchaseHelp => '一度の購入で永久に利用できます。購入済みの魚は、追加するたびに料金がかかることはありません。';

  @override
  String get free => '無料';

  @override
  String get unlocked => '解放済み';

  @override
  String get pendingApproval => '承認待ち';

  @override
  String get purchaseRequired => '要購入';

  @override
  String get confirmingPurchase => '購入を確認中…';

  @override
  String get buyInIos => 'iOS アプリで購入してください';

  @override
  String get awaitingApproval => '購入の承認待ち';

  @override
  String get loadingPrices => '価格を取得中…';

  @override
  String get refreshPurchases => '購入情報を更新';

  @override
  String unlockPrice(String price) {
    return '$price · 永久に解放';
  }

  @override
  String get restorePurchases => '購入を復元';

  @override
  String get refreshing => '更新中…';

  @override
  String get refreshPrices => '価格を更新';

  @override
  String get fishCollectionTitle => '次の小さな仲間との出会い。';

  @override
  String get fishCollectionDescription => '好きな魚を選び、確認して水槽に追加してください。';

  @override
  String get tankFull => '水槽には 6 匹います。魚の種類は引き続き見られます。';

  @override
  String tankCount(int count) {
    return '現在 $count 匹 · 最大 6 匹まで';
  }

  @override
  String addSpecies(String name) {
    return '$nameを追加';
  }

  @override
  String get sceneryCollectionTitle => '風景を変えてみましょう。';

  @override
  String get sceneryCollectionDescription => '好きな風景を選び、確認して切り替えてください。';

  @override
  String get currentScenery => '現在使用している風景です';

  @override
  String get changeSceneryNote => '魚と照明を保ったまま風景を変更します';

  @override
  String get inUse => '使用中';

  @override
  String get useScenery => 'この風景を使う';

  @override
  String get garden => '水草の庭';

  @override
  String get gardenDescription => '青々とした水草、流木、明るい砂の小道';

  @override
  String get zen => '蓮影の石庭';

  @override
  String get zenDescription => '苔むす石と赤い橋、浮葉が揺れる金色の水景';

  @override
  String get reef => '砂影の石灯籠';

  @override
  String get reefDescription => '白砂と黒い石、苔むす灯籠が映える澄んだ青い水';

  @override
  String get ryukin => '琉金';

  @override
  String get ryukinDescription => '紅白の鱗と、絹のように広がる二つの尾';

  @override
  String get vermilion => '朱砂';

  @override
  String get vermilionDescription => '温かなオレンジが、水の中の日常を彩ります';

  @override
  String get ink => '墨金';

  @override
  String get inkDescription => '墨色に金が映える、静かな美しさ';

  @override
  String get angelfish => 'エンゼルフィッシュ';

  @override
  String get angelfishDescription => '銀の鱗に黒い縞、水中の帆のような長いひれ';

  @override
  String get neon => 'ネオンテトラ';

  @override
  String get neonDescription => '赤い影をかすめる、一筋の青い光';

  @override
  String get koi => '錦鯉';

  @override
  String get koiDescription => '紅白と墨の模様、細長い姿でゆったり泳ぎます';

  @override
  String get glasscatfish => 'グラスキャット';

  @override
  String get glasscatfishDescription => '透き通る銀の骨格と、光を探る細いひげ';

  @override
  String get discus => 'ブルーディスカス';

  @override
  String get discusDescription => '青い模様、円盤のような体と紅い瞳';

  @override
  String get exitImmersive => '没入モードを終了';

  @override
  String get switchDay => '昼の光に切り替え';

  @override
  String get switchNight => '月明かりに切り替え';

  @override
  String get soundOff => '水音をオフ';

  @override
  String get soundOn => '水音をオン';

  @override
  String get feedingHint => '水面をタップして、餌を少し撒きましょう';

  @override
  String get feedCenter => 'すぐに餌やり';

  @override
  String get cancelFeeding => '餌やりをやめる';

  @override
  String aquariumCaption(int count, String light) {
    return '$count 匹の魚 · $light';
  }

  @override
  String get moonlight => 'やさしい月明かり';

  @override
  String get daylight => 'やわらかな日差し';

  @override
  String get frontView => '正面';

  @override
  String get sideView => '側面';

  @override
  String get closeView => '近く';

  @override
  String get feeding => '餌やり中';

  @override
  String get feed => '餌やり';

  @override
  String get addFish => '魚を追加';

  @override
  String get fishManager => '魚の管理';

  @override
  String get myTank => '水槽の魚';

  @override
  String get emptyTank => '水槽は空です。「魚を追加」から新しい仲間を迎えましょう。';

  @override
  String removeNamed(String name) {
    return '$nameを水槽から出す';
  }

  @override
  String get removeHint => 'この一匹だけを水槽から出します。同じ種類の魚はまた追加できます。';

  @override
  String get removeAction => '水槽から出す';

  @override
  String get rosterSaveFailed => '変更は反映されましたが、端末に保存できませんでした。';

  @override
  String get changeScenery => '風景';

  @override
  String get immersive => '没入';

  @override
  String get waking => '水景が、目を覚ましています';

  @override
  String get loadingHint => '自分のための、静かなひとときを';

  @override
  String get openFailed => '水景を開けませんでした';

  @override
  String get reopen => 'もう一度開く';

  @override
  String get previewUnavailable => '遊泳プレビューを表示できないため、魚の外観を表示しています';

  @override
  String get aquariumAccessibility => '水草や砂、石の間を泳ぐ魚';

  @override
  String get feedingNotice => '餌がゆっくり沈み、魚たちが近づいてきます。';

  @override
  String get actionFailed => '操作を完了できませんでした。もう一度お試しください。';

  @override
  String get sceneryLocked => 'この風景を購入して解放してください';

  @override
  String get fishLocked => 'この魚を購入して解放してください';

  @override
  String get loadFailed => '水景を読み込めませんでした。もう一度開いてください。';

  @override
  String get initializationFailed => '水景を起動できませんでした。もう一度開いてください。';

  @override
  String get soundUnsupported => 'この端末では水音を利用できません';

  @override
  String get purchaseConfirmed => '購入を確認しました。永久に利用できます。';

  @override
  String get accessUpdated => '購入の利用権を更新しました。無効な内容はロックされました。';

  @override
  String get buyOnDevice => 'iPhone または iPad の临水观鱼アプリで購入してください';

  @override
  String get storeConnectionFailed =>
      'ストアに接続できません。購入済みの内容は利用できます。後ほど価格を更新してください。';

  @override
  String get productsUnavailable =>
      '一部の内容は現在購入できません。後ほど更新してください。購入済みの内容は利用できます。';

  @override
  String get purchaseStateUpdated => '購入状況を更新しました';

  @override
  String get storeUnavailable => 'ストアを利用できません。ネットワークを確認してお試しください。';

  @override
  String get purchaseUnlocked => '永久に解放しました。確認すると利用できます。';

  @override
  String get purchaseVerifying => '購入を確認中です。更新して状況をご確認ください。';

  @override
  String get purchaseCancelled => '購入をキャンセルしました';

  @override
  String get purchasePending => '購入は承認待ちです。承認後、自動的に解放されます。';

  @override
  String get purchaseFailed => '購入を完了できませんでした。後ほどお試しください。';

  @override
  String get purchaseRetry => '購入を完了できませんでした。後ほど再試行するか、購入を復元してください。';

  @override
  String get restoreOnDevice => 'iPhone または iPad の临水观鱼アプリで購入を復元してください';

  @override
  String get nothingToRestore => 'この Apple Account に復元できる購入はありません';

  @override
  String restoredItems(int count) {
    return '$count 項目の永久利用権を復元しました';
  }

  @override
  String get restoreFailed =>
      '復元を完了できませんでした。ネットワークと Apple Account を確認してお試しください。';

  @override
  String get redSea => '紅海のサンゴ';

  @override
  String get redSeaDescription => '淡い砂とターコイズの水に映えるサンゴ';

  @override
  String get oasis => '砂漠のオアシス';

  @override
  String get oasisDescription => '温かな砂岩と静かなエメラルド色の水';

  @override
  String get butterfly => '紅海のチョウチョウウオ';

  @override
  String get butterflyDescription => '黄金色と暗い斜め模様を表現した観賞魚';

  @override
  String get anthias => 'キンギョハナダイ';

  @override
  String get anthiasDescription => 'オレンジ色に紫の輝きを添えた観賞魚';
}
