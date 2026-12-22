import Header from "@/components/Shared/Header/Header";

/* The plain pages outside the garage: contact, the two robot guides and the presentations. The pill
   header is fixed, so the content starts below it. */
export default function WithLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="d-flex flex-column">
      <Header homeHref="/research-portfolio" views="portfolio" />
      <div className="main-content w-100 floating-header-offset">{children}</div>
    </div>
  );
}
