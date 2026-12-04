import AsyncStorage from '@react-native-async-storage/async-storage';
import { CadenceSnapshot } from '../types/domain';

const STORAGE_PREFIX = 'cadence:expo:data:';

export async function readSnapshot(ownerId: string): Promise<CadenceSnapshot | null> {
  const serialized = await AsyncStorage.getItem(`${STORAGE_PREFIX}${ownerId}`);
  if (serialized === null) return null;

  let value: unknown;
  try {
    value = JSON.parse(serialized);
  } catch (error) {
    throw new Error(`Cadence data for ${ownerId} could not be decoded: ${String(error)}`);
  }

  if (
    typeof value !== 'object' ||
    value === null ||
    !('tasks' in value) ||
    !Array.isArray(value.tasks) ||
    !('sessions' in value) ||
    !Array.isArray(value.sessions) ||
    !('preferences' in value) ||
    typeof value.preferences !== 'object' ||
    value.preferences === null ||
    !('profile' in value) ||
    typeof value.profile !== 'object' ||
    value.profile === null
  ) {
    throw new Error(`Cadence data for ${ownerId} has an unsupported format.`);
  }

  return value as CadenceSnapshot;
}

export async function writeSnapshot(ownerId: string, snapshot: CadenceSnapshot): Promise<void> {
  await AsyncStorage.setItem(`${STORAGE_PREFIX}${ownerId}`, JSON.stringify(snapshot));
}
