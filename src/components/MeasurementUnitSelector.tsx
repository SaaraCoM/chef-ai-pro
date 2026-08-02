import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useTranslation } from "@/i18n/LanguageProvider";
import {
  MEASUREMENT_UNIT_VALUES,
  type MeasurementUnit,
} from "@/models/measurementUnit";

interface MeasurementUnitSelectorProps {
  value: MeasurementUnit;
  onChange: (value: MeasurementUnit) => void;
  idPrefix: string;
}

const LABELS: Record<MeasurementUnit, { english: string; spanish: string }> = {
  grams: { english: "Grams (g)", spanish: "Gramos (g)" },
  us_ounces: { english: "US ounces (oz)", spanish: "Onzas EE. UU. (oz)" },
  imperial_ounces: { english: "Imperial / European ounces (oz)", spanish: "Onzas europeas / imperiales (oz)" },
  pounds: { english: "Pounds (lb)", spanish: "Libras (lb)" },
  cups: { english: "Cups", spanish: "Tazas" },
  tablespoons: { english: "Tablespoons", spanish: "Cucharadas" },
};

export function MeasurementUnitSelector({ value, onChange, idPrefix }: MeasurementUnitSelectorProps) {
  const { text } = useTranslation();

  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">
        {text("Recipe measurements", "Medidas de la receta")}
      </legend>
      <RadioGroup
        value={value}
        onValueChange={(next) => onChange(next as MeasurementUnit)}
        className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2"
        aria-label={text("Recipe measurement unit", "Unidad de medida de la receta")}
      >
        {MEASUREMENT_UNIT_VALUES.map((unit) => {
          const optionId = `${idPrefix}-${unit}`;
          return (
            <Label
              key={unit}
              htmlFor={optionId}
              className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border bg-card px-3 py-2 text-sm font-semibold transition-colors has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/10"
            >
              <RadioGroupItem id={optionId} value={unit} />
              <span>{text(LABELS[unit].english, LABELS[unit].spanish)}</span>
            </Label>
          );
        })}
      </RadioGroup>
      <p className="mt-2 text-xs leading-5 text-muted-foreground">
        {text(
          "Countable ingredients can still appear as whole units.",
          "Los ingredientes contables pueden seguir apareciendo como unidades.",
        )}
      </p>
    </fieldset>
  );
}
