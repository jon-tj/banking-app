import { Link, createFileRoute } from "@tanstack/react-router";

import { RouterEditor } from "@/components/bank/RouterEditor";
import { BackLink, CopyNo, Icon, Missing, TemplateChip } from "@/components/bank/ui";
import { pageHead } from "@/lib/bank/search";
import { useAuthed } from "@/lib/bank/store";

export const Route = createFileRoute("/group/$id/router")({
  head: () => pageHead("Group number", "The split rules of a group number: how each payment is divided between the group’s accounts."),
  component: GroupRouterPage,
});

function GroupRouterPage() {
  const { id } = Route.useParams();
  const v = useAuthed();
  if (!v) return null;
  const g = v.group(id);
  const rt = g ? v.groupRouter(g.id) : undefined;
  if (!g || !rt || !v.groupRole(v.me, g)) return <Missing />;
  return (
    <RouterEditor key={JSON.stringify(rt)} v={v} rt={rt} targets={v.groupAccounts(g.id)} canEdit={g.owner === v.me}
      head={
        <>
          <BackLink to="/group/$id/settings" id={g.id}>{g.name} settings</BackLink>
          <section className="acct-head t-router">
            <div>
              <div className="acct-chips"><span className="chip t-router"><Icon name="split" />Group number</span><TemplateChip g={g} /></div>
              <h1>{g.name}</h1>
              <CopyNo no={rt.no} />
              <div className="muted small">Members pay here. Every payment is split between the group’s accounts and credited to the member who paid.</div>
            </div>
            <Link className="btn primary" to="/transfer" search={{ to: rt.id }}><Icon name="arrows" /> Contribute</Link>
          </section>
        </>
      } />
  );
}
