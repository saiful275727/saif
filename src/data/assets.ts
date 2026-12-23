import heroAtelierImg from '../assets/images/hero_atelier_showcase_1798044808391.jpg';
import leatherToteImg from '../assets/images/product_leather_tote_1798044810483.jpg';
import minimalWatchImg from '../assets/images/product_minimal_watch_1798044810487.jpg';
import wirelessHeadphonesImg from '../assets/images/product_wireless_headphones_1798044810012.jpg';
import ceramicPourOverImg from '../assets/images/product_ceramic_pour_over_1798044809870.jpg';
import cottonOvershirtImg from '../assets/images/product_cotton_overshirt_1798044810791.jpg';

export const HERO_IMAGE = heroAtelierImg;

export const BUNDLED_ASSETS: Record<string, string> = {
  'asset:tote': leatherToteImg,
  'asset:watch': minimalWatchImg,
  'asset:headphones': wirelessHeadphonesImg,
  'asset:pourover': ceramicPourOverImg,
  'asset:overshirt': cottonOvershirtImg,
  'asset:hero': heroAtelierImg,
};

export interface PresetVisualOption {
  value: string;
  label: string;
  kind: 'photo' | 'plate';
}

export const PRESET_VISUAL_OPTIONS: PresetVisualOption[] = [
  { value: 'asset:tote', label: 'Leather Tote Photo', kind: 'photo' },
  { value: 'asset:watch', label: 'Minimal Watch Photo', kind: 'photo' },
  { value: 'asset:headphones', label: 'Headphones Photo', kind: 'photo' },
  { value: 'asset:pourover', label: 'Ceramic Pour-Over Photo', kind: 'photo' },
  { value: 'asset:overshirt', label: 'Cotton Overshirt Photo', kind: 'photo' },
  { value: 'plate:notebook', label: 'Studio Plate: Linen Notebook', kind: 'plate' },
  { value: 'plate:wallet', label: 'Studio Plate: Card Wallet', kind: 'plate' },
  { value: 'plate:lamp', label: 'Studio Plate: Desk Lamp', kind: 'plate' },
  { value: 'plate:flask', label: 'Studio Plate: Thermal Flask', kind: 'plate' },
  { value: 'plate:frames', label: 'Studio Plate: Optical Frames', kind: 'plate' },
];
