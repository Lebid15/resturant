import ar from './dictionaries/ar';
import en from './dictionaries/en';
import type { Locale } from './config';

type DeepString<T> = T extends string ? string : { readonly [K in keyof T]: DeepString<T[K]> };

export type Dictionary = DeepString<typeof ar>;
export function getDictionary(locale: Locale): Dictionary {
  return (locale === 'en' ? en : ar) as Dictionary;
}
