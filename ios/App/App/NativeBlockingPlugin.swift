import Foundation
import SwiftUI
import FamilyControls
import ManagedSettings
import Capacitor

@objc(NativeBlockingPlugin)
public class NativeBlockingPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "NativeBlocking"
    public let jsName = "NativeBlocking"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getStatus", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestPermissions", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "selectApps", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setRules", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "startSession", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "endSession", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pauseSession", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "resumeSession", returnType: CAPPluginReturnPromise)
    ]

    private let defaults = UserDefaults(suiteName: "group.app.cadence.focus")
    private var selection = FamilyActivitySelection()
    private let store = ManagedSettingsStore()
    private var isActive = false

    override public func load() {
        if let data = defaults?.data(forKey: "familyActivitySelection"),
           let saved = try? JSONDecoder().decode(FamilyActivitySelection.self, from: data) {
            selection = saved
        }
    }

    @objc func getStatus(_ call: CAPPluginCall) {
        resolveStatus(call)
    }

    @objc func requestPermissions(_ call: CAPPluginCall) {
        guard #available(iOS 16.0, *) else {
            call.resolve(status(authorized: false, message: "Native blocking requires iOS 16 or newer."))
            return
        }
        Task {
            do {
                try await AuthorizationCenter.shared.requestAuthorization(for: .individual)
                resolveStatus(call)
            } catch {
                call.resolve(status(authorized: false, message: "Family Controls authorization was not granted."))
            }
        }
    }

    @objc func selectApps(_ call: CAPPluginCall) {
        guard #available(iOS 16.0, *) else {
            call.resolve(status(authorized: false, message: "Native blocking requires iOS 16 or newer."))
            return
        }

        Task { @MainActor in
            let authorized = AuthorizationCenter.shared.authorizationStatus == .approved
            guard authorized else {
                call.resolve(status(authorized: false, message: "Authorize Family Controls before selecting apps."))
                return
            }

            let picker = NativeActivityPicker(selection: selection) { [weak self] selection in
                guard let self else { return }
                self.selection = selection
                self.saveSelection(selection)
                if self.isActive { self.applySelection(selection) }
                call.resolve(status(authorized: true, message: "Selected apps and websites saved.")
                    .merging(["authorized": true]) { _, new in new })
            }
            let host = UIHostingController(rootView: picker)
            host.modalPresentationStyle = .formSheet
            bridge?.viewController?.present(host, animated: true)
        }
    }

    @objc func setRules(_ call: CAPPluginCall) {
        call.resolve(["active": isActive])
    }

    @objc func startSession(_ call: CAPPluginCall) {
        guard #available(iOS 16.0, *) else {
            call.resolve(["active": false])
            return
        }
        isActive = true
        applySelection(selection)
        call.resolve(["active": isActive])
    }

    @objc func endSession(_ call: CAPPluginCall) {
        clearSelection()
        isActive = false
        call.resolve(["active": false])
    }

    @objc func pauseSession(_ call: CAPPluginCall) {
        clearSelection()
        isActive = false
        call.resolve(["active": false])
    }

    @objc func resumeSession(_ call: CAPPluginCall) {
        isActive = true
        applySelection(selection)
        call.resolve(["active": isActive])
    }

    private func resolveStatus(_ call: CAPPluginCall) {
        guard #available(iOS 16.0, *) else {
            call.resolve(status(authorized: false, message: "Native blocking requires iOS 16 or newer."))
            return
        }
        let authorized = AuthorizationCenter.shared.authorizationStatus == .approved
        call.resolve(status(
            authorized: authorized,
            message: authorized ? "Family Controls authorization is active." : "Family Controls authorization is required."
        ))
    }

    private func status(authorized: Bool, message: String) -> [String: Any] {
        [
            "available": true,
            "authorized": authorized,
            "usageAccess": authorized,
            "accessibility": authorized,
            "active": isActive,
            "message": message
        ]
    }

    private func applySelection(_ selection: FamilyActivitySelection) {
        guard #available(iOS 16.0, *) else { return }
        store.shield.applications = selection.applicationTokens
        store.shield.applicationCategories = .specific(selection.categoryTokens)
        store.shield.webDomains = selection.webDomainTokens
    }

    private func clearSelection() {
        store.shield.applications = nil
        store.shield.applicationCategories = nil
        store.shield.webDomains = nil
    }

    private func saveSelection(_ selection: FamilyActivitySelection) {
        guard let data = try? JSONEncoder().encode(selection) else { return }
        defaults?.set(data, forKey: "familyActivitySelection")
    }
}

@available(iOS 16.0, *)
private struct NativeActivityPicker: View {
    @State var selection: FamilyActivitySelection
    let onDone: (FamilyActivitySelection) -> Void

    init(selection: FamilyActivitySelection, onDone: @escaping (FamilyActivitySelection) -> Void) {
        _selection = State(initialValue: selection)
        self.onDone = onDone
    }

    var body: some View {
        NavigationStack {
            FamilyActivityPicker(selection: $selection)
                .navigationTitle("Choose distractions")
                .toolbar {
                    ToolbarItem(placement: .confirmationAction) {
                        Button("Save") { onDone(selection) }
                    }
                }
        }
    }
}
