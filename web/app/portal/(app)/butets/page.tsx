import { StaffAvatar } from "@/components/staff/Avatar";
import { Notice, PageTitle } from "@/components/staff/ui";
import { cn } from "@/lib/cn";
import {
  BOARD,
  BRIGADE_POSITIONS,
  CEO,
  CEO_CHILDREN,
  DEPARTMENTS,
  buildOrg,
  type Brigade,
  type Dept,
  type DeptKey,
  type Org,
  type OrgPerson,
  type TreeChild,
  type Unit,
} from "@/lib/org";
import { requireStaff } from "@/lib/staff";

export const metadata = { title: "Байгууллагын бүтэц" };

/** Миний → Байгууллагын бүтэц: бүх ажилтан харна. Хэлтэс, нэгжийг албан тушаалаар нь бүрдүүлнэ (lib/org.ts). */
export default async function OrgPage() {
  const { supabase, has } = await requireStaff();
  const { data, error } = await supabase.rpc("org_chart");
  if (error || !data) {
    return (
      <div className="flex flex-col gap-6">
        <PageTitle title="Байгууллагын бүтэц" />
        <Notice tone="info">Бүтцийг уншиж чадсангүй. Supabase дээр web/supabase/org_chart.sql-ийг ажиллуулсан эсэхээ шалгана уу.</Notice>
      </div>
    );
  }
  const org = buildOrg(data as OrgPerson[]);
  const keys = Object.keys(DEPARTMENTS) as DeptKey[];

  return (
    <div className="flex flex-col gap-8">
      <PageTitle title="Байгууллагын бүтэц">
        <span className="text-sm text-muted">Нийт {org.total} ажилтан</span>
      </PageTitle>

      <section className="overflow-x-auto rounded-card bg-white p-5 md:p-7">
        <div className="org-tree">
          <ul>
            <li>
              <Node title={BOARD} tone="navy" />
              <ul>
                <li>
                  <Node title={CEO} people={org.top.get(CEO)} tone="ocean" />
                  <ul>{CEO_CHILDREN.map((c) => branch(c, org))}</ul>
                </li>
              </ul>
            </li>
          </ul>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        {keys.map((k) => (
          <DeptPanel key={k} dept={org.depts[k]} />
        ))}
      </section>

      {has("hr") && org.unassigned.length > 0 && (
        <section className="flex flex-col gap-3 rounded-card border border-dashed border-[#f0c36d] bg-[#fffaf0] p-5 md:p-7">
          <h2 className="text-lg font-extrabold text-navy">Хэлтэст хамаарал тодорхойгүй</h2>
          <p className="text-sm text-muted">
            Эдгээр албан тушаал аль хэлтэс, нэгжид хамаарахыг тодорхойлоогүй байна. Энэ хэсэг зөвхөн хүний нөөцөд харагдана.
          </p>
          <PeopleGrid people={org.unassigned} />
        </section>
      )}

      <p className="text-xs text-muted">
        Бүтэц ажилтны албан тушаалаар автоматаар бүрдэнэ. Албан тушаал өөрчлөгдвөл энд шууд тусна.
      </p>
    </div>
  );
}

/** Албан тушаалын хүн: дээд удирдлага эсвэл тухайн албан тушаал даргалдаг хэлтсийн дарга (Ерөнхий нягтлан бодогч) */
function peopleFor(org: Org, position: string) {
  return org.top.get(position) ?? Object.values(org.depts).find((d) => d.headTitle === position)?.heads ?? [];
}

/** parent: дээрх албан тушаал. Хэлтсийн дарга нь яг тэр бол хэлтсийн хайрцагт нэрийг давтахгүй. */
function branch(c: TreeChild, org: Org, parent?: string) {
  if (typeof c === "string") {
    const d = org.depts[c];
    return (
      <li key={c}>
        <Node title={d.title} people={d.headTitle === parent ? [] : d.heads} note={`${d.count} ажилтан`} href={`#dept-${c}`} tone="dept" />
      </li>
    );
  }
  if ("pass" in c) {
    // Захиралд шууд харьяалагдах хэлтэс: хайрцаггүй шугамаар бусад хэлтэстэй нэг түвшинд буулгана
    return (
      <li key={`pass-${c.pass}`} className="org-pass">
        {/* Шугам яг голоор (left: 50%), дээд, доод холбох шугамтай нэг шулуун байна */}
        <div aria-hidden="true" className={cn("hidden min-[72rem]:block min-[72rem]:w-44", LEVEL_H)}>
          <span className="ml-[50%] block h-full border-l-2 border-line" />
        </div>
        <ul>{branch(c.pass, org, parent)}</ul>
      </li>
    );
  }
  return (
    <li key={c.position}>
      <Node title={c.position} people={peopleFor(org, c.position)} className={LEVEL_H} />
      <ul>{c.children.map((x) => branch(x, org, c.position))}</ul>
    </li>
  );
}

/** Захирлын доорх түвшний хайрцаг, шугамын өндөр: бүгд ижил байж хэлтсүүд нэг мөрөнд буух ёстой */
const LEVEL_H = "min-[72rem]:h-24 min-[72rem]:justify-center";

function Node({
  title,
  people = [],
  note,
  href,
  tone,
  className,
}: {
  title: string;
  people?: OrgPerson[];
  note?: string;
  href?: string;
  tone?: "navy" | "ocean" | "dept";
  className?: string;
}) {
  const dark = tone === "navy" || tone === "ocean";
  const cls = cn(
    "org-node flex w-full max-w-xs flex-col gap-0.5 rounded-[12px] border px-4 py-3 text-left min-[72rem]:w-44 min-[72rem]:text-center",
    tone === "navy" && "border-navy bg-navy text-white",
    tone === "ocean" && "border-ocean bg-ocean text-white",
    tone === "dept" && "border-blue/40 bg-sky text-navy",
    !tone && "border-line bg-white text-navy",
    href && "no-underline hover:border-blue hover:text-navy",
    className,
  );
  const body = (
    <>
      <b className="text-[14px] leading-snug">{title}</b>
      {people.map((p) => (
        <span key={p.id} className={cn("text-[13px]", dark ? "text-white/80" : "text-muted")}>
          {p.full_name}
        </span>
      ))}
      {note && <span className="text-xs font-semibold text-blue-dark">{note}</span>}
    </>
  );
  return href ? (
    <a href={href} className={cls}>
      {body}
    </a>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function DeptPanel({ dept: d }: { dept: Dept }) {
  return (
    <section id={`dept-${d.key}`} className="flex scroll-mt-6 flex-col gap-5 rounded-card border border-ph bg-white p-5 md:p-7">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-extrabold text-navy">{d.title}</h2>
        <span className="text-sm text-muted">{d.count} ажилтан</span>
      </div>

      <div className="flex flex-col gap-2">
        <Label>Хэлтсийн дарга</Label>
        {d.heads.length ? (
          <PeopleGrid people={d.heads} />
        ) : (
          <span className="text-sm text-muted">{d.headTitle}: томилогдоогүй</span>
        )}
      </div>

      {d.members.length > 0 && (
        <div className="flex flex-col gap-2">
          <Label>Ажилтнууд</Label>
          <PeopleGrid people={d.members} />
        </div>
      )}
      <Vacant positions={d.vacant} />

      {d.units.map((u) => (
        <UnitBlock key={u.key} unit={u} />
      ))}
    </section>
  );
}

function UnitBlock({ unit: u }: { unit: Unit }) {
  return (
    <div className="flex flex-col gap-3 rounded-[14px] bg-soft p-4 md:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-[16px] font-bold text-navy">{u.title}</h3>
        <span className="text-xs text-muted">{u.count} ажилтан</span>
      </div>
      {u.members.length > 0 ? (
        <PeopleGrid people={u.members} />
      ) : (
        !u.brigades.length && !u.vacant.length && <span className="text-sm text-muted">Ажилтангүй</span>
      )}
      <Vacant positions={u.vacant} />
      {u.brigades.length > 0 && (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,280px),1fr))] gap-3">
          {u.brigades.map((b) => (
            <BrigadeCard key={b.instructor.id} brigade={b} />
          ))}
        </div>
      )}
      {u.loose.length > 0 && (
        <div className="flex flex-col gap-2">
          <Label>Зааварлагч оноогоогүй</Label>
          <PeopleGrid people={u.loose} />
        </div>
      )}
    </div>
  );
}

function BrigadeCard({ brigade: b }: { brigade: Brigade }) {
  const byPosition = BRIGADE_POSITIONS.map((pos) => [pos, b.members.filter((m) => m.position === pos)] as const).filter(([, list]) => list.length);
  return (
    <div className="flex flex-col gap-3 rounded-[12px] border border-ph bg-white p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm font-bold text-navy">Бригад{b.group ? ` · ${b.group}` : ""}</span>
        <span className="text-xs text-muted">{b.members.length + 1} хүн</span>
      </div>
      <Person p={b.instructor} />
      {byPosition.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-blue-dark">Бригадын гишүүд ({b.members.length})</summary>
          <dl className="mt-3 flex flex-col gap-2 text-[14px]">
            {byPosition.map(([pos, list]) => (
              <div key={pos} className="flex flex-col">
                <dt className="text-xs font-bold text-muted">
                  {pos} ({list.length})
                </dt>
                <dd className="text-navy">{list.map((m) => m.full_name).join(", ")}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </div>
  );
}

function PeopleGrid({ people }: { people: OrgPerson[] }) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,230px),1fr))] gap-3">
      {people.map((p) => (
        <li key={p.id}>
          <Person p={p} />
        </li>
      ))}
    </ul>
  );
}

function Person({ p }: { p: OrgPerson }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <StaffAvatar name={p.full_name} src={p.photo_url} className="size-10 text-sm" />
      <div className="flex min-w-0 flex-col">
        <b className="truncate text-[15px] text-navy">{p.full_name}</b>
        <span className="text-[13px] leading-snug text-muted">{p.position}</span>
        {p.official && <span className="text-xs leading-snug text-muted/80">Албан тушаал: {p.official}</span>}
        {p.childcare_until && (
          <span className="text-xs font-semibold leading-snug text-[#9a3b8f]">Хүүхэд асрах чөлөөтэй, {p.childcare_until.replaceAll("-", ".")} хүртэл</span>
        )}
      </div>
    </div>
  );
}

/** Сул орон тоо: хүн томилогдмогц жагсаалтаас өөрөө алга болно */
function Vacant({ positions }: { positions: string[] }) {
  if (!positions.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Label>Сул орон тоо</Label>
      {positions.map((pos) => (
        <span key={pos} className="rounded-full border border-dashed border-line bg-white px-3 py-1 text-[13px] font-semibold text-muted">
          {pos}
        </span>
      ))}
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <span className="text-xs font-bold tracking-[.08em] text-muted uppercase">{children}</span>;
}
