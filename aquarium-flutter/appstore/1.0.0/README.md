# 临水观鱼 · App Store 首发资料

2026 年 11 月 10 日 · iPhone / iPad · 1.0.0（38）

以当前 Flutter 工程和已存在的 iOS 模拟器构建为准。历史交付使用过「一方水境」「观鱼」和 2.x 内部版本号。本次三个商店本地化均保留 App 内正式品牌名「临水观鱼」。

## App Store Connect 填写顺序

| 位置 | 填写内容 | 状态 |
| --- | --- | --- |
| 新建 App | iOS · Bundle ID `app.oneaquarium.oneAquarium` · 建议主语言简体中文 · SKU 建议 `oneaquarium-ios` | Bundle ID 来自项目。主语言及 SKU 为建议，已有记录以账户为准 |
| App 信息 | 主类别建议「生活方式」，副类别可留空。年龄分级按实际内容填写，预期 4+。不选儿童类别 | 需在账户确认 |
| iOS 版本 | 版本 1.0.0，当前工程构建号 38。简中、英文（美国）、日文的名称、副标题、宣传文本、描述及关键词见 `metadata/` | 文案已核对，构建须以实际上传记录为准 |
| 版本说明 | App Store 首次发布时该字段不可用。若账户已有已发布版本，三语文件中的多语言更新文案可备用 | 需确认是否首发 |
| 价格与销售范围 | 建议基础 App 免费下载。7 项买断分别设置价格与销售范围。商店语言和销售地区分开配置 | 需确认定价、首发地区、协议、税务与收款信息 |
| 版权与内容权利 | 填权利取得年份及实际权利主体。核对用户提供的图标、场景参考、鱼纹理和音频等资产的商业使用权，保留授权资料 | 需确认 |
| 用户支持与隐私链接 | 上传 `web/` 的三语页面，替换邮箱占位符。分别填可公开访问的 HTTPS 支持及隐私链接。营销 URL 有正式主页时填写 | 需真实邮箱及发布域名。项目内的默认反馈邮箱为空 |
| App 隐私 | 按下节核验无追踪、数据收集及支持邮件 | 需账户持有人确认 |
| 应用内购买 | 7 项非消耗型 · 21 条本地化见 `metadata/In-App-Purchases.tsv` · 首次内购随应用版本一起送审 | 需配置线上商品与价格、补 7 张审核截图、真机验证 |
| 产品页截图 | `metadata/Asset-Matrix.tsv` 列出 24 张，覆盖两种设备和三个语言。iPhone 6.1／6.3 英寸栏位 1206 × 2622，iPad 13 英寸 2064 × 2752 | 24 张 JPG 已校验 |
| 创意素材 | 产品页标题图 3840 × 1646、搜索结果图 3840 × 2560。两个 JPG 无透明通道，三语可共用无文字画面 | 已出草稿，使用此前应用画面裁切、放大，建议从正式构建刷新。按账户入口与资格决定是否采用 |
| 图标 | `artwork/AppIcon-1024.png` 为工程内置 1024 × 1024 不透明图标 | 文件已核验，随签名构建交付 |
| App Review | 审核备注见 `review/App-Review-Notes-en.txt`，无 App 登录。填写审核联系人姓名、电话、邮箱。录屏脚本见 `review/Recording-and-QA.md` | 备注可复制。真机视频链接和联系人仍待落实 |
| 发布方式 | 建议审核通过后手动发布 | 需确认 |

产品页四张图的顺序为水草庭院、投喂、月色、沉浸。iPhone 图片使用现有真实 App 画面等比缩小并居中裁切，导出为 1206 × 2622 的无透明通道 JPG。请在简中、英文（美国）、日文对应语言的 iPhone 6.1／6.3 英寸截屏栏位上传各自的 `iphone-6.3/` 四张图。iPad 截图使用 2064 × 2752 的原尺寸画面。换景面板会显示商品暂不可购提示，本次产品页第四张采用沉浸画面。7 张内购审核图及真机审核录屏仍待补充。

## 送审前优先处理

1. **新构建。** 使用构建 38 或更新版本录制真机视频并送审。构建 38 已移除关于页三击解锁和本地权限旁路。
2. **支持邮箱与公开网页。** 提供专用邮箱和域名。三语网页模板中用真实邮箱替换 `{{SUPPORT_EMAIL}}`，按适用要求补齐运营主体和联系信息，部署后用无登录浏览器核验。用项目已有的 `FEEDBACK_EMAIL` 构建参数让 App 关于页也显示同一邮箱，重新生成签名包。
3. **线上 IAP 与真实设备。** 上线前完成付费协议、税务及银行资料，录入七项商品。用正式签名的测试构建在真机 Sandbox 或 TestFlight 检查商品、当地币种、购买、恢复、拒绝或取消和离线体验。模拟商品定价只供本地测试。
4. **签名与账号表单。** 用正式 `Runner` Scheme 构建、校验、上传，确保构建号高于此版本已经上传的构建。核实加密出口合规问题，按最终二进制实际使用的加密方式回答。按选择的地区完成账户提示的额外声明，例如欧盟商家状态、中国大陆地区可能适用的备案及合规字段。

## App 隐私填写依据

当前原生版本无账号、广告、行为分析或独立服务端。水族箱资源随包安装，语言和设置存本机。Apple StoreKit 负责付款并提供本地验证权益。现有代码和政策支持「无追踪」，以及在确认开发者和集成方没有需披露的采集时选择「不收集数据」。

如启用支持邮箱，按真实处理方式评估开发者收到的邮箱、反馈正文和附件。若符合 Apple 对低频、可选、用户主动提供等全部豁免条件，可按其规则处理，否则填写适用的联系方式或客户支持数据类型。归档后检查最终依赖和 Xcode 隐私报告，使 App 内政策、公开政策与隐私标签一致。若网页另接分析或服务，需按网站实际情况更新网页声明。

## Apple 官方参考

- [App 信息与隐私链接](https://developer.apple.com/help/app-store-connect/reference/app-information/app-information/)
- [平台版本字段及审核信息](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information/)
- [截图规格](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/)
- [创意素材规格](https://developer.apple.com/help/app-store-connect/reference/app-information/creative-assets-specifications/)
- [App Review 指南](https://developer.apple.com/app-store/review/guidelines/)
- [App 隐私标签](https://developer.apple.com/app-store/app-privacy-details/)
- [内购字段](https://developer.apple.com/help/app-store-connect/reference/in-app-purchases-and-subscriptions/in-app-purchase-information/)
- [首次提交内购](https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/submit-an-in-app-purchase/)
- [上传工具与 SDK 要求](https://developer.apple.com/news/upcoming-requirements/)
