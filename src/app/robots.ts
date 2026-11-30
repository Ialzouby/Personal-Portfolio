import { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
    return {
        rules: {
            userAgent: '*',
            allow: '/',
            disallow: ['/private/', '/lab'],
        },
        sitemap: 'https://issam.up.railway.app/sitemap.xml',
    }
}
