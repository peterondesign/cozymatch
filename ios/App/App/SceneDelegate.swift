import UIKit
import Capacitor
import StoreKit

class CozyBridgeController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(CozyProPlugin())
    }
}

@objc(CozyProPlugin)
class CozyProPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "CozyProPlugin"
    let jsName = "CozyPro"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "product", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "ownership", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "purchase", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restore", returnType: CAPPluginReturnPromise)
    ]
    private let productID = "cozy_matcha_premium"
    private var updates: Task<Void, Never>?

    override func load() {
        updates = Task { @MainActor [weak self] in
            for await update in Transaction.updates {
                guard case .verified(let transaction) = update, transaction.productID == self?.productID else { continue }
                await transaction.finish()
                self?.bridge?.triggerWindowJSEvent(eventName: "cozy-pro-changed")
            }
        }
    }

    deinit { updates?.cancel() }

    private func loadProduct() async throws -> Product {
        let products = try await Product.products(for: [productID])
        guard let product = products.first, product.type == .nonConsumable else {
            throw StoreKitError.notAvailableInStorefront
        }
        return product
    }

    private func hasPro() async -> Bool {
        for await result in Transaction.currentEntitlements {
            if case .verified(let tx) = result, tx.productID == productID, tx.revocationDate == nil { return true }
        }
        return false
    }

    @objc func ownership(_ call: CAPPluginCall) {
        Task { call.resolve(["owned": await hasPro()]) }
    }

    @objc func product(_ call: CAPPluginCall) {
        Task {
            do { call.resolve(["price": try await loadProduct().displayPrice]) }
            catch { call.reject(error.localizedDescription) }
        }
    }

    @objc func restore(_ call: CAPPluginCall) {
        Task {
            do {
                try await AppStore.sync()
                call.resolve(["owned": await hasPro()])
            } catch { call.reject(error.localizedDescription) }
        }
    }

    @objc func purchase(_ call: CAPPluginCall) {
        Task { @MainActor in
            do {
                let product = try await loadProduct()
                switch try await product.purchase() {
                case .success(.verified(let tx)) where tx.productID == productID && tx.revocationDate == nil:
                    await tx.finish()
                    call.resolve(["owned": true])
                case .pending: call.reject("Purchase pending approval.")
                case .userCancelled: call.reject("Purchase cancelled.")
                default: call.reject("Could not verify this purchase.")
                }
            } catch { call.reject(error.localizedDescription) }
        }
    }
}

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = CozyBridgeController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}
