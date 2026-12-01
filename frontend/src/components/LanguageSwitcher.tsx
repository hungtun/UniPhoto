import { useI18n } from "../i18n/I18nContext";
import type { Language } from "../i18n/translations";
import { LiquidSegmented } from "./LiquidGlass";

interface LanguageSwitcherProps {
  compact?: boolean;
}

const OPTIONS: { value: Language; label: string }[] = [
  { value: "vi", label: "VI" },
  { value: "en", label: "EN" },
];

export default function LanguageSwitcher({
  compact = false,
}: LanguageSwitcherProps) {
  const { lang, setLang, t } = useI18n();

  return (
    <LiquidSegmented
      value={lang}
      options={OPTIONS}
      onChange={setLang}
      size={compact ? "sm" : "md"}
      title={t.app.switchLangTooltip}
    />
  );
}
