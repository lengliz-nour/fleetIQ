export const ALL_CATEGORIES_VALUE = 'Toutes';

export const CATEGORY_OPTIONS = [
  { value: ALL_CATEGORIES_VALUE, label: 'Toutes' },
  { value: 'economique', label: 'Économique' },
  { value: 'compacte', label: 'Compacte' },
  { value: 'berline', label: 'Berline' },
  { value: 'SUV', label: 'SUV' },
  { value: 'luxe', label: 'Luxe' },
];

export const VALID_CATEGORY_VALUES = CATEGORY_OPTIONS
  .filter((category) => category.value !== ALL_CATEGORIES_VALUE)
  .map((category) => category.value);

export const normalizeCategoryForApi = (categorie) => {
  if (!categorie || categorie === ALL_CATEGORIES_VALUE) {
    return undefined;
  }

  return VALID_CATEGORY_VALUES.includes(categorie) ? categorie : undefined;
};
