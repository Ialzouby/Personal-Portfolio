import { presentations } from "@/../public/data/PresentationData";
import PresentationDetailsClient from "./PresentationDetailsClient";
import { Metadata } from "next";
import { notFound } from "next/navigation";

export const dynamicParams = false; // an address that is not a presentation is a real 404
export function generateStaticParams() {
    return presentations.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
    const { slug } = await params;
    const presentation = presentations.find((p) => p.slug === slug);

    if (!presentation) {
        return {
            title: "Presentation Not Found",
            description: "The requested presentation could not be found.",
        };
    }

    return {
        title: `${presentation.title} | Issam Alzouby`,
        description: presentation.description,
        keywords: presentation.tags,
        openGraph: {
            title: presentation.title,
            description: presentation.description,
            type: "article",
        },
    };
}

const PresentationDetailsPage = async ({ params }: { params: Promise<{ slug: string }> }) => {
    const { slug } = await params;
    const presentation = presentations.find((p) => p.slug === slug);

    if (!presentation) notFound();

    // Generate JSON-LD
    const address = `https://issamalzouby.com/presentations/${slug}`;
    // "January 2026" -> "2026-01"
    const [month, year] = presentation.date.split(" ");
    const monthNumber = "JanFebMarAprMayJunJulAugSepOctNovDec".indexOf(month.slice(0, 3)) / 3 + 1;
    const jsonLd = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "PresentationDigitalDocument",
                name: presentation.title,
                description: presentation.description,
                url: address,
                author: { "@type": "Person", "@id": "https://issamalzouby.com/#person", name: "Issam Alzouby", url: "https://issamalzouby.com" },
                datePublished: `${year}-${String(monthNumber).padStart(2, "0")}`,
                keywords: presentation.tags.join(", "),
                inLanguage: "en",
            },
            {
                "@type": "BreadcrumbList",
                itemListElement: [
                    { "@type": "ListItem", position: 1, name: "Research Portfolio", item: "https://issamalzouby.com/research-portfolio" },
                    { "@type": "ListItem", position: 2, name: "Research", item: "https://issamalzouby.com/research-portfolio/research" },
                    { "@type": "ListItem", position: 3, name: presentation.title, item: address },
                ],
            },
        ],
    };

    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
            />
            <PresentationDetailsClient presentation={presentation} />
        </>
    );
};

export default PresentationDetailsPage;
