"use server";

import { revalidatePath } from "next/cache";
import { run } from "@/lib/action";
import { changeQuantity, removeLine, removeSelected, removeUnavailable, selectAll, selectLine } from "@/lib/cart";

/** 장바구니 화면의 버튼들 (Java CartController). 결과 후 화면을 새로 그려 금액·배송비·헤더 수량을 맞춘다 */
async function done<T>(fn: () => Promise<T>) {
  return run(async () => {
    await fn();
    revalidatePath("/", "layout");
    return null;
  });
}

export async function cartQuantity(id: number, quantity: number) {
  return done(() => changeQuantity(id, quantity));
}

export async function cartSelect(id: number, selected: boolean) {
  return done(() => selectLine(id, selected));
}

export async function cartSelectAll(selected: boolean) {
  return done(() => selectAll(selected));
}

export async function cartDelete(id: number) {
  return done(() => removeLine(id));
}

export async function cartDeleteSelected() {
  return done(() => removeSelected());
}

export async function cartDeleteUnavailable() {
  return done(() => removeUnavailable());
}
