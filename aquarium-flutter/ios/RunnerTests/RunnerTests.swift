import XCTest
import StoreKit
import StoreKitTest
@testable import Runner

class RunnerTests: XCTestCase {
  @MainActor
  func testStoreKitPermanentUnlocksAndRefunds() async throws {
    let url = try XCTUnwrap(Bundle(for: RunnerTests.self)
      .url(forResource: "Products", withExtension: "storekit"))
    let session = try SKTestSession(contentsOf: url)
    session.resetToDefaultState()
    session.clearTransactions()
    session.disableDialogs = true
    defer { session.clearTransactions() }

    let store = AquariumStore()
    let empty = await store.currentOwned()
    XCTAssertTrue(empty.isEmpty)
    let initial = await store.refresh()
    XCTAssertEqual((initial["prices"] as? [String: String])?.count, 7)

    for id in AquariumStore.productIDs.sorted() {
      let purchased = try await store.purchase(id)
      XCTAssertEqual(purchased["status"] as? String, "purchased")
      XCTAssertTrue((purchased["owned"] as? [String] ?? []).contains(id))
    }
    let transactions = session.allTransactions()
    XCTAssertEqual(transactions.count, 7)
    // Repeated "purchase" resolves current entitlement without a second charge.
    _ = try await store.purchase("app.oneaquarium.fish.discus")
    XCTAssertEqual(session.allTransactions().count, 7)

    // Recreate the service: entitlement persistence comes from StoreKit.
    let restarted = AquariumStore()
    let owned = await restarted.currentOwned()
    XCTAssertEqual(owned, AquariumStore.productIDs)
    let restored = try await restarted.restore()
    XCTAssertEqual(Set(restored["owned"] as? [String] ?? []), AquariumStore.productIDs)

    let transaction = try XCTUnwrap(transactions.first {
      $0.productIdentifier == "app.oneaquarium.fish.discus"
    })
    try session.refundTransaction(identifier: transaction.identifier)
    // A StoreKitTest refund is asynchronous; wait for the signed cache to change.
    var refunded = await restarted.currentOwned()
    for _ in 0..<30 where refunded.contains("app.oneaquarium.fish.discus") {
      try await Task.sleep(nanoseconds: 100_000_000)
      refunded = await restarted.currentOwned()
    }
    XCTAssertFalse(refunded.contains("app.oneaquarium.fish.discus"))
    XCTAssertEqual(refunded.count, 6)

    do {
      _ = try await restarted.purchase("unknown.product")
      XCTFail("Unknown products must not be purchasable")
    } catch { }
  }
}
