import Flutter
import StoreKit

/// StoreKit keeps signed transactions on the device, including across restarts.
/// Only verified current entitlements grant access; UserDefaults is not a source.
@MainActor
final class AquariumStore: NSObject {
  static let productIDs: Set<String> = [
    "app.oneaquarium.fish.angelfish", "app.oneaquarium.fish.neon",
    "app.oneaquarium.fish.kois", "app.oneaquarium.fish.glasscatfish",
    "app.oneaquarium.fish.discus",
    "app.oneaquarium.scenery.zen", "app.oneaquarium.scenery.reef"
  ]
  private let channel: FlutterMethodChannel?
  private var products: [String: Product] = [:]
  private var pending: Set<String> = []
  private var updates: Task<Void, Never>?
  private var revision = 0
  private var exclusiveOperation = false

  init(channel: FlutterMethodChannel? = nil) {
    self.channel = channel
    super.init()
  }

  func start() {
    guard updates == nil else { return }
    updates = Task { [weak self] in
      for await result in Transaction.updates {
        guard let self else { return }
        // Unverified transactions must never unlock or be acknowledged.
        guard case .verified(let transaction) = result,
              Self.productIDs.contains(transaction.productID) else { continue }
        self.pending.remove(transaction.productID)
        let state = await self.settledSnapshot(for: transaction)
        self.channel?.invokeMethod("changed", arguments: state)
        await transaction.finish()
      }
    }
  }

  deinit { updates?.cancel() }

  func currentOwned() async -> Set<String> {
    var owned: Set<String> = []
    for await result in Transaction.currentEntitlements {
      guard case .verified(let transaction) = result,
            Self.productIDs.contains(transaction.productID),
            transaction.productType == .nonConsumable,
            transaction.revocationDate == nil,
            !transaction.isUpgraded else { continue }
      owned.insert(transaction.productID)
    }
    return owned
  }

  private func snapshot() async -> [String: Any] {
    revision += 1
    let snapshotRevision = revision
    let owned = await currentOwned()
    pending.subtract(owned)
    return [
      "revision": snapshotRevision,
      "owned": Array(owned).sorted(),
      "pending": Array(pending).sorted(),
      "prices": products.mapValues { $0.displayPrice }
    ]
  }

  /// StoreKit's current-entitlement cache can lag a verified purchase/refund
  /// notification briefly. Wait for that signed cache, never grant a local flag.
  private func settledSnapshot(for transaction: Transaction) async -> [String: Any] {
    let expected = transaction.revocationDate == nil &&
      transaction.productType == .nonConsumable && !transaction.isUpgraded
    for _ in 0..<30 {
      let state = await snapshot()
      let owns = (state["owned"] as? [String] ?? []).contains(transaction.productID)
      if owns == expected { return state }
      try? await Task.sleep(nanoseconds: 100_000_000)
    }
    return await snapshot()
  }

  func refresh() async -> [String: Any] {
    // Publish cached signed entitlements before any network product request.
    // Offline relaunch must not wait for a storefront timeout to use purchases.
    channel?.invokeMethod("changed", arguments: await snapshot())
    for await result in Transaction.unfinished {
      if case .verified(let transaction) = result,
         Self.productIDs.contains(transaction.productID),
         transaction.productType == .nonConsumable {
        await transaction.finish()
      }
    }
    var errorMessage: String?
    do {
      let fetched = try await Product.products(for: Array(Self.productIDs))
      products = Dictionary(uniqueKeysWithValues: fetched
        .filter { Self.productIDs.contains($0.id) && $0.type == .nonConsumable }
        .map { ($0.id, $0) })
    } catch {
      // Cached entitlements remain available offline. Stale prices cannot be
      // used for a new checkout after a failed product request.
      products = [:]
      errorMessage = "storeUnavailable"
    }
    var state = await snapshot()
    if let errorMessage { state["storeError"] = errorMessage }
    state["missingProducts"] = Array(Self.productIDs.subtracting(products.keys)).sorted()
    return state
  }

  func purchase(_ id: String) async throws -> [String: Any] {
    guard !exclusiveOperation else { throw StoreFailure.busy }
    guard Self.productIDs.contains(id), let product = products[id],
          product.type == .nonConsumable else { throw StoreFailure.missingProduct }
    guard AppStore.canMakePayments else { throw StoreFailure.paymentsDisabled }
    exclusiveOperation = true
    defer { exclusiveOperation = false }
    if await currentOwned().contains(id) {
      var state = await snapshot()
      state["status"] = "purchased"
      return state
    }
    let status: String
    var purchasedTransaction: Transaction?
    switch try await product.purchase() {
    case .success(let result):
      guard case .verified(let transaction) = result,
            transaction.productID == id,
            transaction.productType == .nonConsumable,
            transaction.revocationDate == nil else { throw StoreFailure.unverified }
      pending.remove(id)
      // Entitlements are already durably held by StoreKit before finish.
      await transaction.finish()
      purchasedTransaction = transaction
      status = "purchased"
    case .userCancelled:
      status = "cancelled"
    case .pending:
      pending.insert(id)
      status = "pending"
    @unknown default:
      throw StoreFailure.unexpected
    }
    var state: [String: Any]
    if let purchasedTransaction {
      state = await settledSnapshot(for: purchasedTransaction)
    } else {
      state = await snapshot()
    }
    state["status"] = status
    return state
  }

  func restore() async throws -> [String: Any] {
    guard !exclusiveOperation else { throw StoreFailure.busy }
    exclusiveOperation = true
    defer { exclusiveOperation = false }
    // Explicit user action only: AppStore.sync can prompt for authentication.
    try await AppStore.sync()
    return await refresh()
  }

  func handle(_ call: FlutterMethodCall, result: @escaping FlutterResult) {
    Task {
      do {
        switch call.method {
        case "refresh":
          result(await refresh())
        case "restore":
          result(try await restore())
        case "purchase":
          guard let args = call.arguments as? [String: Any],
                let id = args["id"] as? String else { throw StoreFailure.missingProduct }
          result(try await purchase(id))
        default:
          result(FlutterMethodNotImplemented)
        }
      } catch {
        // No receipt, account identifier or payment data enters the renderer.
        result(FlutterError(code: "STORE_ERROR", message: "购买操作未完成", details: nil))
      }
    }
  }

  private enum StoreFailure: Error {
    case busy, missingProduct, paymentsDisabled, unverified, unexpected
  }
}
