import { NextRequest, NextResponse } from "next/server";
import { deleteEntry } from "@/lib/db";

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) {
    return NextResponse.json({ error: "id must be a positive integer" }, { status: 400 });
  }
  if (!(await deleteEntry(Number(id)))) {
    return NextResponse.json({ error: "Entry not found" }, { status: 404 });
  }
  return new NextResponse(null, { status: 204 });
}
