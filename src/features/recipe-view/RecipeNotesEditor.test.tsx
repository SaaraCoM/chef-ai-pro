import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { RecipeNotesEditor } from "./RecipeNotesEditor";

describe("RecipeNotesEditor", () => {
  it("submits an edited note and exposes its saved state accessibly", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(
      <LanguageProvider>
        <RecipeNotesEditor initialNotes="Use less salt" saving={false} onSave={onSave} />
      </LanguageProvider>,
    );

    const textarea = screen.getByLabelText("Your personal notes");
    const button = screen.getByRole("button", { name: "Save note" });

    expect(button).toBeDisabled();
    fireEvent.change(textarea, { target: { value: "Use less salt and cook for 5 more minutes" } });
    expect(screen.getByRole("status")).toHaveTextContent("Unsaved changes");
    expect(button).toBeEnabled();

    fireEvent.click(button);
    await waitFor(() => expect(onSave).toHaveBeenCalledWith("Use less salt and cook for 5 more minutes"));
  });
});
