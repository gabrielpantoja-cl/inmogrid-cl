# inmogrid.cl

An open, collaborative platform for real estate professionals in Chile. It does not sell or broker property, and nobody can pay for ranking.

**Live site:** [inmogrid.cl](https://inmogrid.cl)

![inmogrid.cl transaction map, with statistics and the communes with the most data](docs/images/mapa-referenciales.webp)

## Features

- Map of property transactions, filtered by commune, land use, year and source
- Free market-comparison appraisal with a value range and confidence score ([method and measured error](docs/tasacion-algoritmo.md))
- Forum, blog, events and a directory of professionals and property registries (CBR)
- Public [API](https://inmogrid.cl/api/v1/docs) for transaction data and appraisals

Map tiles are published by [sig.gabrielpantoja.cl](https://github.com/gabrielpantoja-cl/sig.gabrielpantoja.cl), an open GIS for eco-informatics and land appraisal.

## Stack

Next.js 15, React 19, TypeScript, Prisma, Supabase (PostgreSQL and Auth), Tailwind CSS and Vercel.

## Getting started

You need Node.js 20 or later and a Supabase project.

```bash
git clone https://github.com/gabrielpantoja-cl/inmogrid-cl.git
cd inmogrid-cl
npm install
cp .env.example .env.local   # fill in your values
npm run prisma:generate
npm run dev                  # http://localhost:3000
```

Transaction data comes from an external pipeline and is not included in this repository.

Before opening a pull request, run `npm run lint`, `npx tsc --noEmit` and `npm test`.

## Documentation

The project docs are written in Spanish.

- [Manifesto](docs/manifesto.md) and [vision](docs/vision.md)
- [Architecture](docs/architecture.md) and [design decisions](docs/adr/)
- [Roadmap](docs/ROADMAP.md)
- [Contributing](CONTRIBUTING.md), [code of conduct](CODE_OF_CONDUCT.md) and [security policy](SECURITY.md)

## License

[MIT](LICENSE). Data published on the platform has its own [terms of use](https://inmogrid.cl/terms).
