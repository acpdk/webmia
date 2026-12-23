import { site } from "./site.ts";

interface Labels {
  skip: string;
  menu: string;
  legal: string;
  notFoundTitle: string;
  notFoundText: string;
  notFoundLink: string;
  example: string;
}

const english: Labels = {
  skip: "Skip to content",
  menu: "Main menu",
  legal: "Legal",
  notFoundTitle: "Page not found",
  notFoundText: "This address does not lead anywhere. It may have moved.",
  notFoundLink: "Go to the home page",
  example: "This is an example site: the business, the people and the figures are invented.",
};

const spanish: Labels = {
  skip: "Saltar al contenido",
  menu: "Menú principal",
  legal: "Legal",
  notFoundTitle: "Página no encontrada",
  notFoundText: "Esta dirección no lleva a ninguna parte. Puede que haya cambiado.",
  notFoundLink: "Ir a la página de inicio",
  example: "Esta web es un ejemplo: el negocio, las personas y las cifras son inventados.",
};

const pending = Object.fromEntries(
  Object.entries(english).map(([key, text]) => [key, `[[PENDING: translate "${text}"]]`]),
) as unknown as Labels;

// Add the site's language here. Until then its labels stay marked and the site cannot be published.
const translations: Record<string, Labels> = { en: english, es: spanish };

export const labels = translations[new Intl.Locale(site.site.language).language] ?? pending;
