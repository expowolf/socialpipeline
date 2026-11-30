import { PageHeader } from "@/components/app-shell";
import { LogoBoxed, LogoCaps, LogoIntegrated, LogoMonogramText, LogoTallBox, LogoMark } from "@/components/logo";

const LOGOS = [
  { n: 1, name: "Boxed monogram", note: "Square box, name underneath", el: <LogoBoxed size={130} /> },
  { n: 2, name: "Capitals wordmark", note: "Tall, thin, condensed caps", el: <LogoCaps size={70} /> },
  { n: 3, name: "Monogram + name", note: "Name beside, second line indented", el: <LogoMonogramText size={130} /> },
  { n: 4, name: "Tall box", note: "S-ocial / P-ipeline inside a tall box", el: <LogoTallBox size={150} /> },
  { n: 5, name: "Integrated", note: "S-ocial / P-ipeline, no box", el: <LogoIntegrated size={180} /> },
];

export default function BrandPage() {
  return (
    <>
      <PageHeader title="Brand" description="The five logos from the sketch, plus the small app icon." />
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {LOGOS.map((l) => (
          <div key={l.n} className="flex flex-col rounded-xl border bg-white/80 shadow-sm backdrop-blur">
            <div className="grid min-h-72 flex-1 place-items-center p-6">{l.el}</div>
            <div className="border-t px-4 py-2.5 text-[13px]">
              <span className="font-medium text-slate-900">{l.n}. {l.name}</span>
              <span className="text-muted-foreground"> · {l.note}</span>
            </div>
          </div>
        ))}
        <div className="flex flex-col rounded-xl border bg-white/80 shadow-sm backdrop-blur">
          <div className="flex min-h-64 flex-1 items-center justify-center gap-4 p-6">
            <LogoMark size={64} /><LogoMark size={44} /><LogoMark size={30} />
          </div>
          <div className="border-t px-4 py-2.5 text-[13px]">
            <span className="font-medium text-slate-900">App icon</span>
            <span className="text-muted-foreground"> · sidebar and phone sizes</span>
          </div>
        </div>
      </div>
    </>
  );
}
