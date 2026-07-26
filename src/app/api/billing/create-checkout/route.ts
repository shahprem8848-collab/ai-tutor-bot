import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Pricing tiers
export const PRICING_TIERS = {
  free: {
    name: "Free",
    price: 0,
    description: "Up to 3 courses, 100 students total",
    limits: { maxCourses: 3, maxStudents: 100 },
  },
  pro: {
    name: "Pro",
    price: 29,
    description: "Up to 10 courses, 500 students total",
    limits: { maxCourses: 10, maxStudents: 500 },
  },
  enterprise: {
    name: "Enterprise",
    price: 99,
    description: "Unlimited courses and students",
    limits: { maxCourses: -1, maxStudents: -1 }, // -1 = unlimited
  },
};

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { tier } = await req.json();

  if (!tier || !PRICING_TIERS[tier as keyof typeof PRICING_TIERS]) {
    return NextResponse.json(
      { error: "Invalid tier selected" },
      { status: 400 }
    );
  }

  const selectedTier = PRICING_TIERS[tier as keyof typeof PRICING_TIERS];

  // For the free tier, just update the creator's plan
  if (selectedTier.price === 0) {
    const { error } = await supabase
      .from("creators")
      .update({
        plan_tier: tier,
        plan_status: "active",
      })
      .eq("id", user.id);

    if (error) {
      return NextResponse.json(
        { error: "Failed to update plan" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      tier,
      message: "Plan updated to Free tier",
    });
  }

  // For paid tiers, in a real implementation you would:
  // 1. Create a Stripe checkout session
  // 2. Return the session URL for redirect
  // For this prototype, we'll simulate the checkout

  // Simulate Stripe checkout session creation
  const checkoutSessionId = `cs_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  // In production, you would create a real Stripe session:
  // const session = await stripe.checkout.sessions.create({
  //   mode: "subscription",
  //   payment_method_types: ["card"],
  //   line_items: [{ price: stripePriceId, quantity: 1 }],
  //   success_url: `${process.env.NEXT_PUBLIC_APP_URL}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
  //   cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/billing/cancel`,
  //   client_reference_id: user.id,
  //   subscription_data: { metadata: { creator_id: user.id, tier } },
  // });

  // Store pending subscription in database
  const { error: billingError } = await supabase
    .from("creator_billing")
    .insert({
      creator_id: user.id,
      tier,
      status: "pending",
      stripe_session_id: checkoutSessionId,
      amount: selectedTier.price,
    });

  if (billingError) {
    // If table doesn't exist, that's okay for prototype
    console.log("Billing table may not exist yet, continuing with simulation");
  }

  // Return a simulated checkout URL
  // In production, this would be session.url from Stripe
  return NextResponse.json({
    success: true,
    checkoutUrl: `/billing/success?session_id=${checkoutSessionId}&tier=${tier}`,
    sessionId: checkoutSessionId,
    amount: selectedTier.price,
    tier,
    // For prototype: auto-complete the payment
    simulatePayment: true,
  });
}

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Get creator's current plan
  const { data: creator } = await supabase
    .from("creators")
    .select("plan_tier, plan_status")
    .eq("id", user.id)
    .single();

  // Get usage stats
  const { data: courses } = await supabase
    .from("courses")
    .select("id")
    .eq("creator_id", user.id);

  const { data: enrollments } = await supabase
    .from("course_enrollments")
    .select("course_id, student_id")
    .in(
      "course_id",
      courses?.map((c) => c.id) ?? []
    );

  const uniqueStudents = new Set(enrollments?.map((e) => e.student_id)).size;

  const currentTier = creator?.plan_tier ?? "free";
  const tierInfo = PRICING_TIERS[currentTier as keyof typeof PRICING_TIERS];

  return NextResponse.json({
    currentTier,
    planStatus: creator?.plan_status ?? "inactive",
    usage: {
      courses: courses?.length ?? 0,
      students: uniqueStudents,
    },
    limits: tierInfo.limits,
    tiers: PRICING_TIERS,
  });
}