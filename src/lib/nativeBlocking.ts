import { Capacitor, registerPlugin } from '@capacitor/core';
import type { BlockingRule } from '../types/blocklist';

export interface NativeBlockingStatus {
  available: boolean;
  authorized: boolean;
  usageAccess: boolean;
  accessibility: boolean;
  active: boolean;
  message?: string;
}

interface NativeBlockingPlugin {
  getStatus(): Promise<NativeBlockingStatus>;
  requestPermissions(): Promise<NativeBlockingStatus>;
  selectApps(): Promise<{ authorized: boolean }>;
  setRules(options: { rules: BlockingRule[] }): Promise<{ active: boolean }>;
  startSession(options: { rules: BlockingRule[] }): Promise<{ active: boolean }>;
  endSession(): Promise<{ active: boolean }>;
  pauseSession(): Promise<{ active: boolean }>;
  resumeSession(options: { rules: BlockingRule[] }): Promise<{ active: boolean }>;
}

const NativeBlocking = registerPlugin<NativeBlockingPlugin>('NativeBlocking');

export const isNativeBlockingPlatform = () =>
  Capacitor.isNativePlatform() && (Capacitor.getPlatform() === 'android' || Capacitor.getPlatform() === 'ios');

export async function getNativeBlockingStatus(): Promise<NativeBlockingStatus> {
  if (!isNativeBlockingPlatform()) {
    return { available: false, authorized: false, usageAccess: false, accessibility: false, active: false };
  }
  return NativeBlocking.getStatus();
}

export async function requestNativeBlockingPermissions(): Promise<NativeBlockingStatus> {
  if (!isNativeBlockingPlatform()) {
    return { available: false, authorized: false, usageAccess: false, accessibility: false, active: false };
  }
  return NativeBlocking.requestPermissions();
}

export async function selectNativeBlockedApps(): Promise<boolean> {
  if (!isNativeBlockingPlatform()) return false;
  const result = await NativeBlocking.selectApps();
  return result.authorized;
}

export async function setNativeBlockingRules(rules: BlockingRule[]): Promise<void> {
  if (isNativeBlockingPlatform()) await NativeBlocking.setRules({ rules });
}

export async function startNativeBlocking(rules: BlockingRule[]): Promise<void> {
  if (isNativeBlockingPlatform()) await NativeBlocking.startSession({ rules });
}

export async function endNativeBlocking(): Promise<void> {
  if (isNativeBlockingPlatform()) await NativeBlocking.endSession();
}

export async function pauseNativeBlocking(): Promise<void> {
  if (isNativeBlockingPlatform()) await NativeBlocking.pauseSession();
}

export async function resumeNativeBlocking(rules: BlockingRule[]): Promise<void> {
  if (isNativeBlockingPlatform()) await NativeBlocking.resumeSession({ rules });
}
