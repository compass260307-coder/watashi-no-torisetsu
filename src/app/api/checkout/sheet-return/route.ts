import { NextRequest, NextResponse } from "next/server";
import { getCheckoutBaseUrl } from "@/lib/checkout-sheet";
import { getStripe } from "@/lib/stripe-server";

export async function GET(request: NextRequest) {
  const origin = new URL(getCheckoutBaseUrl(request)).origin;
  function redirect(path = "/") {
    const url = new URL(origin + path);
    return NextResponse.redirect(url, {
      status: 303,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const id = request.nextUrl.searchParams.get("session_id");
  if (!id || !/^cs_(test|live)_[A-Za-z0-9]+$/.test(id)) return redirect();

  try {
    const session = await getStripe()?.checkout.sessions.retrieve(id);
    if (session?.metadata?.checkout_ui !== "sheet") return redirect();

    // PayPay の中断も同じ URL に戻る。ここでは遷移先だけを決め、権限付与は webhook に任せる。
    const paid = session.payment_status === "paid" || session.status === "complete";
    const path = paid ? session.metadata.sheet_success_path : session.metadata.sheet_cancel_path;
    if (!path?.startsWith("/") || path.startsWith("//") || path.startsWith("/\\") || /[\r\n\t]/.test(path)) {
      return redirect();
    }
    return redirect(paid ? path.replace("{CHECKOUT_SESSION_ID}", id) : path);
  } catch {
    return redirect();
  }
}
