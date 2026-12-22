import { MetadataRoute } from 'next'
import { presentations } from '@/../public/data/PresentationData'

const SITE = 'https://issamalzouby.com'

export default function sitemap(): MetadataRoute.Sitemap {
    return [
        '',
        '/research-portfolio',
        '/research-portfolio/research',
        '/research-portfolio/projects',
        '/research-portfolio/teaching',
        '/bud-e-v2',
        '/minmoov',
        '/contact',
        ...presentations.map(({ slug }) => `/presentations/${slug}`),
    ].map((path) => ({ url: SITE + path }))
}
