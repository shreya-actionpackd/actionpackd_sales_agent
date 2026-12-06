import { EstimatorForm } from "@/components/estimator-form";
import { catalogue } from "@/lib/ops";
import { requireUser } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export default async function EstimatorPage() {
  const products = await catalogue(await requireUser());
  return (
    <>
      <h1>Finance estimator</h1>
      <p className="lede">Pick catalogue features, add hours, infra, and API cost. The recommended price uses the tenant’s target margin. Export it as a quote.</p>
      <div style={{ marginTop: 16 }}>
        <EstimatorForm products={products} />
      </div>
    </>
  );
}
