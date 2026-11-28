/**
 * Brighter kit v1 — the contract between the site and the day modules served by the advent API.
 * The site exposes these on globalThis.__BRIGHTER_KIT__; days import them from "@brighter/kit".
 * This file is copied into the API repo by `npm run sync-kit`: change it here, never there.
 */
import type { ReactNode, JSX } from 'react';

export type Wing = 'studios' | 'build' | 'independant';

export interface DayMeta {
  title: string;
  wing: Wing;
  tags?: string[];
  /** One line shown on the paper tag once opened. */
  teaser?: string;
}

/** Props every day's default export receives. */
export interface DayProps {
  day: number;
}

export interface ProseProps { children: ReactNode }
export interface DevlogProps { project: string; version?: string; date?: string; children: ReactNode }
export interface VideoProps {
  /** YouTube video id (played through youtube-nocookie) … */
  youtube?: string;
  /** … or a file imported from the day's folder. */
  src?: string;
  poster?: string;
  title: string;
}
export interface TikTokProps { id: string; title: string }
export interface ImageProps { src: string; alt: string; caption?: string }
export interface GalleryProps { images: ImageProps[] }
export interface LinkCardProps { href: string; title: string; description?: string }
export interface CalloutProps { tone?: 'fire' | 'frost' | 'star'; title?: string; children: ReactNode }
export interface CodeProps { children: string; lang?: string }
export interface GiftRevealProps {
  /** What the gift is, shown before revealing ("Un mois de Claude Pro"). */
  label: string;
  /** The code or link revealed on click. */
  secret: string;
  hint?: ReactNode;
}
export interface StatProps { value: string | number; label: string }

export interface KitComponents {
  Prose(props: ProseProps): JSX.Element;
  Devlog(props: DevlogProps): JSX.Element;
  Video(props: VideoProps): JSX.Element;
  TikTok(props: TikTokProps): JSX.Element;
  Image(props: ImageProps): JSX.Element;
  Gallery(props: GalleryProps): JSX.Element;
  LinkCard(props: LinkCardProps): JSX.Element;
  Callout(props: CalloutProps): JSX.Element;
  Code(props: CodeProps): JSX.Element;
  GiftReveal(props: GiftRevealProps): JSX.Element;
  Stat(props: StatProps): JSX.Element;
}

export declare const Prose: KitComponents['Prose'];
export declare const Devlog: KitComponents['Devlog'];
export declare const Video: KitComponents['Video'];
export declare const TikTok: KitComponents['TikTok'];
export declare const Image: KitComponents['Image'];
export declare const Gallery: KitComponents['Gallery'];
export declare const LinkCard: KitComponents['LinkCard'];
export declare const Callout: KitComponents['Callout'];
export declare const Code: KitComponents['Code'];
export declare const GiftReveal: KitComponents['GiftReveal'];
export declare const Stat: KitComponents['Stat'];
