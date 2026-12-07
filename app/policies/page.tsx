import { getConfig } from "../../lib/store";
import { deliveryText, returnsText } from "../../lib/config";
export const dynamic = "force-dynamic";
export default async function Policies() {
  const store = await getConfig();
  return (
    <main className="desk">
      <div className="pageHead">
        <a href="/">Finfolk Aquatics</a>
        <h1>
          Shop policies<em>.</em>
        </h1>
      </div>
      {Object.entries({
        Delivery: deliveryText + " " + store.delivery,
        Returns: returnsText,
        "Live arrival": store.guarantee,
        "Terms of sale": store.terms,
        Privacy: store.privacy,
        Contact: store.contact,
      }).map(
        ([title, content]) =>
          content && (
            <section key={title} className="orderCard">
              <h2>{title}</h2>
              <p style={{ whiteSpace: "pre-line" }}>{content}</p>
            </section>
          ),
      )}
    </main>
  );
}
