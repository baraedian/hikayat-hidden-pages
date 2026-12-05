import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { IllustratedSpread } from "@/components/library/illustrated-spread";
import type { Unit } from "@/lib/library";

const baseUnit: Unit = {
  id: "p1",
  title: "Page",
  text: "Text",
  image_path: "landscape.webp",
  image_portrait_path: "portrait.webp",
  image_alt: "Picture",
  image_url: "https://example.test/landscape.webp",
  image_portrait_url: "https://example.test/portrait.webp",
};

function renderSpread(unit: Unit = baseUnit) {
  return render(
    <IllustratedSpread
      locale="en"
      unit={unit}
      title="Story"
      index={0}
      total={1}
      font={1}
      preview={false}
      direction="none"
      navigation={null}
      onTurn={() => {}}
    />,
  );
}

const mobile = (c: HTMLElement) => c.querySelector<HTMLImageElement>(".page-art-mobile");
const desktop = (c: HTMLElement) => c.querySelector<HTMLImageElement>(".page-art-desktop");

afterEach(() => cleanup());

describe("Illustrated spread pictures", () => {
  it("shows the landscape on phones and the portrait on larger screens", () => {
    const { container } = renderSpread();
    expect(mobile(container)?.src).toBe(baseUnit.image_url);
    expect(desktop(container)?.src).toBe(baseUnit.image_portrait_url);
  });

  it("keeps the phone picture when only the portrait fails, and falls back on desktop", () => {
    const { container } = renderSpread();
    fireEvent.error(desktop(container)!);
    expect(mobile(container)?.src).toBe(baseUnit.image_url);
    expect(desktop(container)?.src).toBe(baseUnit.image_url);
    expect(container.querySelector(".page-placeholder-desktop")).toBeNull();
  });

  it("keeps the portrait when only the landscape fails", () => {
    const { container } = renderSpread();
    fireEvent.error(mobile(container)!);
    expect(mobile(container)).toBeNull();
    expect(container.querySelector(".page-placeholder-mobile")).not.toBeNull();
    expect(desktop(container)?.src).toBe(baseUnit.image_portrait_url);
  });

  it("shows the desktop placeholder only when both pictures fail", () => {
    const { container } = renderSpread();
    fireEvent.error(desktop(container)!);
    fireEvent.error(desktop(container)!);
    expect(desktop(container)).toBeNull();
    expect(container.querySelector(".page-placeholder-desktop")).not.toBeNull();
    expect(container.querySelector(".page-placeholder-mobile")).not.toBeNull();
  });

  it("uses the page picture on desktop when no portrait exists", () => {
    const { container } = renderSpread({ ...baseUnit, image_portrait_url: "" });
    expect(desktop(container)?.src).toBe(baseUnit.image_url);
  });
});
