import {
  PiGithubLogo,
  PiLinkedinLogo,
  PiEnvelopeSimple,
  PiFilePdf,
  PiGraduationCap,
} from "react-icons/pi";

const LINKS = [
  { label: "Garage Lab", href: "/" },
  { label: "Research Portfolio", href: "/research-portfolio" },
  { label: "Research", href: "/research-portfolio/research" },
  { label: "Projects", href: "/research-portfolio/projects" },
  { label: "Speaking", href: "/research-portfolio/teaching" },
  { label: "BUD-E v2 guide", href: "/bud-e-v2" },
  { label: "min-E guide", href: "/minmoov" },
  { label: "Contact", href: "/contact" },
];

const SOCIAL = [
  { label: "GitHub", href: "https://github.com/Ialzouby", icon: <PiGithubLogo /> },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/alzouby/", icon: <PiLinkedinLogo /> },
  { label: "Google Scholar", href: "https://scholar.google.com/citations?user=G51wdWQAAAAJ&hl=en", icon: <PiGraduationCap /> },
  { label: "Download CV", href: "/IssamAlzouby-CV.pdf", icon: <PiFilePdf /> },
  { label: "Email", href: "mailto:ialzouby@charlotte.edu", icon: <PiEnvelopeSimple /> },
];

const AFFILIATIONS = [
  ["irepair", "iRepairCLT"],
  ["stanford", "Stanford University"],
  ["stanford-hai", "Stanford HAI"],
  ["duke", "Duke Heart Center"],
  ["unc-som", "UNC School of Medicine"],
  ["uncc", "UNC Charlotte"],
  ["dc", "Data Connectors"],
  ["charlotte", "Charlotte AI4Health Center"],
];

const Footer = () => (
  <footer className="footer-section border-top mt-5 pt-5 pb-4">
    <div className="container text-center">
      <p className="fs-four fw-semibold n5-color mb-2">Issam Alzouby</p>
      <p className="fs-eight text-footer-content mx-auto mb-4" style={{ maxWidth: "500px" }}>
        Designing intelligent systems with precision, empathy, and bold imagination.
      </p>

      <nav className="d-flex flex-wrap justify-content-center gap-3 mb-3" aria-label="Footer">
        {LINKS.map(({ label, href }) => (
          <a key={href} href={href} className="text-footer-link fs-eight">{label}</a>
        ))}
      </nav>

      <div className="d-flex justify-content-center gap-3 mb-4">
        {SOCIAL.map(({ label, href, icon }) => (
          <a key={href} href={href} className="footer-icon" aria-label={label}>{icon}</a>
        ))}
      </div>

      <div className="d-flex justify-content-center flex-wrap gap-3 gap-md-4 py-3 border-top border-secondary-subtle">
        {AFFILIATIONS.map(([file, name]) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={file}
            src={`/images/logos-sm/${file}.webp`}
            alt={name}
            width={70}
            height={70}
            loading="lazy"
            decoding="async"
            className="footer-affiliation-logo"
            style={{ objectFit: "contain" }}
          />
        ))}
      </div>

      <div className="fs-eight fw-medium text-footer-content text-center mb-4">
        © {new Date().getFullYear()} Issam Alzouby &nbsp;•&nbsp; AI Engineer & Researcher
      </div>
    </div>
  </footer>
);

export default Footer;
