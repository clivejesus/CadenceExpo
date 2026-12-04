import type { LucideIcon } from 'lucide-react-native';
import Activity from 'lucide-react-native/icons/activity';
import AudioLines from 'lucide-react-native/icons/audio-lines';
import CloudLightning from 'lucide-react-native/icons/cloud-lightning';
import CloudRain from 'lucide-react-native/icons/cloud-rain';
import Coffee from 'lucide-react-native/icons/coffee';
import Drum from 'lucide-react-native/icons/drum';
import Flame from 'lucide-react-native/icons/flame';
import Guitar from 'lucide-react-native/icons/guitar';
import Moon from 'lucide-react-native/icons/moon';
import Music2 from 'lucide-react-native/icons/music-2';
import Piano from 'lucide-react-native/icons/piano';
import Radio from 'lucide-react-native/icons/radio';
import TreePine from 'lucide-react-native/icons/tree-pine';
import Waves from 'lucide-react-native/icons/waves';
import Wind from 'lucide-react-native/icons/wind';

export type SoundCategoryId = 'focus' | 'nature' | 'ambience' | 'music';

export interface SoundCategory {
  id: SoundCategoryId;
  label: string;
}

export interface AmbientSound {
  id: string;
  name: string;
  description: string;
  icon: LucideIcon;
  premium: boolean;
  category: SoundCategoryId;
  accent: string;
  tag?: string;
}

export const soundCategories: SoundCategory[] = [
  { id: 'focus', label: 'Focus' },
  { id: 'nature', label: 'Nature' },
  { id: 'ambience', label: 'Ambience' },
  { id: 'music', label: 'Music' },
];

export const ambientSounds: AmbientSound[] = [
  { id: 'silence', name: 'Deep Silence', description: 'No sound, pure focus', icon: Moon, premium: false, category: 'focus', accent: '#94a3b8' },
  { id: 'white', name: 'White Noise', description: 'Even coverage to mask distraction', icon: AudioLines, premium: false, category: 'focus', accent: '#e2e8f0', tag: 'Broadband · masks speech' },
  { id: 'brown', name: 'Brown Noise', description: 'Warm low-end hum', icon: Radio, premium: true, category: 'focus', accent: '#b45309', tag: 'Low frequency · deep focus' },
  { id: 'rain', name: 'Rainfall', description: 'Steady rain on a window', icon: CloudRain, premium: false, category: 'nature', accent: '#38bdf8', tag: 'Steady · no lyrics' },
  { id: 'ocean', name: 'Ocean Waves', description: 'Slow rolling tide', icon: Waves, premium: true, category: 'nature', accent: '#06b6d4', tag: 'Slow swell · ~0.1 Hz' },
  { id: 'forest', name: 'Forest Morning', description: 'Birdsong & light wind', icon: TreePine, premium: true, category: 'nature', accent: '#22c55e' },
  { id: 'wind', name: 'Highland Wind', description: 'Gusts across open fields', icon: Wind, premium: true, category: 'nature', accent: '#64748b' },
  { id: 'thunder', name: 'Thunderstorm', description: 'Distant thunder & heavy rain', icon: CloudLightning, premium: true, category: 'nature', accent: '#6366f1' },
  { id: 'cafe', name: 'Cafe Ambience', description: 'Soft chatter & espresso', icon: Coffee, premium: true, category: 'ambience', accent: '#f59e0b', tag: '74 dB murmur · steady' },
  { id: 'fireplace', name: 'Fireplace', description: 'Crackling logs & warmth', icon: Flame, premium: true, category: 'ambience', accent: '#ef4444' },
  { id: 'night', name: 'Night Fall', description: 'Crickets & calm darkness', icon: Moon, premium: true, category: 'ambience', accent: '#8b5cf6' },
  { id: 'classical', name: 'Classical Piano', description: 'Unhurried chamber harmony', icon: Piano, premium: false, category: 'music', accent: '#fbbf24', tag: 'Soft · Bach & Satie' },
  { id: 'gymnopedie', name: 'Gymnopédie', description: 'Satie · weightless, slow piano', icon: Piano, premium: false, category: 'music', accent: '#facc15', tag: 'Satie · public domain' },
  { id: 'moonlight', name: 'Moonlight Sonata', description: 'Beethoven · rolling triplets', icon: Moon, premium: false, category: 'music', accent: '#93c5fd', tag: 'Beethoven · public domain' },
  { id: 'canon', name: 'Canon in D', description: 'Pachelbel · gentle arpeggios', icon: Guitar, premium: false, category: 'music', accent: '#86efac', tag: 'Pachelbel · public domain' },
  { id: 'cinematic', name: 'Cinematic Piano', description: 'Emotional, repeating arpeggios', icon: Piano, premium: false, category: 'music', accent: '#f9a8d4', tag: 'Original · Einaudi-inspired' },
  { id: 'cinematicStrings', name: 'Cinematic Strings', description: 'Warm, slowly swelling pads', icon: Music2, premium: false, category: 'music', accent: '#c4b5fd', tag: 'Original · Zimmer-inspired' },
  { id: 'nocturne', name: 'Nocturne', description: 'Flowing night piano', icon: Piano, premium: false, category: 'music', accent: '#fcd34d', tag: 'Original · Chopin-inspired' },
  { id: 'lofi', name: 'Lo-fi Beats', description: 'Chill instrumental loops', icon: Music2, premium: false, category: 'music', accent: '#f472b6', tag: 'No lyrics · ~70 BPM' },
  { id: 'beats', name: 'Study Beats', description: 'Steady pulse for deep work', icon: Drum, premium: true, category: 'music', accent: '#fb7185', tag: 'No lyrics · ~75 BPM' },
  { id: 'guitar', name: 'Ambient Guitar', description: 'Slow arpeggios, soft ambience', icon: Guitar, premium: true, category: 'music', accent: '#34d399', tag: 'No lyrics · slow arpeggios' },
  { id: 'focuswave', name: 'Focus Waves', description: 'Warm alpha pulse for calm focus', icon: Activity, premium: true, category: 'music', accent: '#818cf8', tag: '8 Hz alpha pulsing' },
  { id: 'piano', name: 'Soft Piano', description: 'Gentle keys, slow tempo', icon: Piano, premium: true, category: 'music', accent: '#f59e0b', tag: 'No lyrics · slow tempo' },
];
