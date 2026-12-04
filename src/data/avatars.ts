export interface AvatarPreset {
  id: string;
  name: string;
  seed: string;
}

export const avatarPresets: AvatarPreset[] = [
  { id: 'adventurer-ember', name: 'Ember', seed: 'cadence-ember' },
  { id: 'adventurer-mika', name: 'Mika', seed: 'cadence-mika' },
  { id: 'adventurer-sage', name: 'Sage', seed: 'cadence-sage' },
  { id: 'adventurer-river', name: 'River', seed: 'cadence-river' },
  { id: 'adventurer-sunny', name: 'Sunny', seed: 'cadence-sunny' },
  { id: 'adventurer-ash', name: 'Ash', seed: 'cadence-ash' },
  { id: 'adventurer-indigo', name: 'Indigo', seed: 'cadence-indigo' },
  { id: 'adventurer-jules', name: 'Jules', seed: 'cadence-jules' },
  { id: 'adventurer-remy', name: 'Remy', seed: 'cadence-remy' },
  { id: 'adventurer-skye', name: 'Skye', seed: 'cadence-skye' },
  { id: 'adventurer-alex', name: 'Alex', seed: 'cadence-alex' },
  { id: 'adventurer-noor', name: 'Noor', seed: 'cadence-noor' },
];

export const defaultAvatarId = 'adventurer-ember';
export const presetAvatarValue = (id: string) => `preset:${id}`;
