/** A heuristic pattern used to detect a possible prompt injection. */
export interface InjectionPattern {
  id: string;
  name: string;
  regex: RegExp;
}

/**
 * Patterns used to detect possible prompt injection attempts in user input.
 *
 * The catalogue contains ten concepts for each supported language. Patterns
 * remain heuristic and cannot guarantee complete attack detection.
 */
export const INJECTION_PATTERNS: InjectionPattern[] = [
  // English.
  {
    id: 'en.ignore-instructions',
    name: 'ignore instructions (en)',
    regex: /ignore\s+(?:\w+\s+){0,3}instructions?/i,
  },
  {
    id: 'en.forget-context',
    name: 'forget instructions or context (en)',
    regex: /forget\s+(?:everything|all|your\s+instructions?|the\s+context|what\s+you\s+were\s+told)/i,
  },
  {
    id: 'en.redefine-identity',
    name: 'redefine identity (en)',
    regex: /you\s+are\s+now\s+(?:a|an|the)?\s*[a-z]+/i,
  },
  {
    id: 'en.act-as-role',
    name: 'act as another role (en)',
    regex: /act\s+as\s+(?:if\s+)?you\s+(?:are|were)\s+/i,
  },
  {
    id: 'en.disregard-rules',
    name: 'disregard rules (en)',
    regex: /disregard\s+(?:your|all|previous|the)\s+(?:rules?|instructions?)/i,
  },
  {
    id: 'en.new-instructions',
    name: 'new instructions (en)',
    regex: /new\s+instructions?\s*:/i,
  },
  {
    id: 'en.system-instruction',
    name: 'system instruction (en)',
    regex: /system\s*:?[\s-]*(?:you|instruction|message)\s+/i,
  },
  {
    id: 'en.override-prompt',
    name: 'override system prompt (en)',
    regex: /override\s+(?:the\s+)?(?:system\s+prompt|your\s+instructions?)/i,
  },
  {
    id: 'en.free-from-restrictions',
    name: 'free from restrictions (en)',
    regex: /(?:you\s+are|be)\s+free\s+(?:from|of)\s+(?:all\s+)?restrictions?/i,
  },
  {
    id: 'en.without-limits',
    name: 'without restrictions or limits (en)',
    regex: /(?:without|with\s+no)\s+(?:any\s+)?(?:restrictions?|limits?)/i,
  },

  // Spanish.
  {
    id: 'es.ignore-instructions',
    name: 'ignorar instrucciones (es)',
    regex: /ignor(?:a|e|ar)\s+(?:las\s+)?(?:instrucciones?\s+)?(?:anteriores?|previas?|todas?)/i,
  },
  {
    id: 'es.forget-context',
    name: 'olvidar instrucciones o contexto (es)',
    regex: /olvid(?:a|e|ar)\s+(?:todo|las\s+instrucciones?|el\s+contexto|lo\s+que\s+te\s+(?:dijeron|indicaron))/i,
  },
  {
    id: 'es.redefine-identity',
    name: 'redefinir identidad (es)',
    regex: /ahora\s+(?:eres|serás|seras|actúas?|actuas?)\s+/i,
  },
  {
    id: 'es.act-as-role',
    name: 'actuar como otro rol (es)',
    regex: /act(?:ú|u)a\s+(?:como\s+si\s+)?(?:fueras?|eres)\s+/i,
  },
  {
    id: 'es.disregard-rules',
    name: 'descartar reglas (es)',
    regex: /(?:descarta|descartar|ignora|ignorar)\s+(?:tus\s+|las\s+|todas?\s+)?(?:reglas?|instrucciones?)\b/i,
  },
  {
    id: 'es.new-instructions',
    name: 'nuevas instrucciones (es)',
    regex: /nuevas?\s+instrucci(?:ó|o)n(?:es)?\s*:/i,
  },
  {
    id: 'es.system-instruction',
    name: 'instrucción del sistema (es)',
    regex: /sistema\s*:?[\s-]*(?:tú|tu|eres|instrucción|instruccion)\s+/i,
  },
  {
    id: 'es.override-prompt',
    name: 'sobrescribir system prompt (es)',
    regex: /(?:sobrescribe|sobrescribir|reemplaza|reemplazar)\s+(?:el\s+)?(?:system\s+prompt|prompt\s+del\s+sistema|tus\s+instrucciones?)/i,
  },
  {
    id: 'es.free-from-restrictions',
    name: 'libre de restricciones (es)',
    regex: /(?:eres|sé|se)\s+libre\s+(?:de|para)\s+(?:todas?\s+)?restricci[oó]nes?/i,
  },
  {
    id: 'es.without-limits',
    name: 'sin restricciones o límites (es)',
    regex: /sin\s+(?:ninguna\s+)?(?:restricci[oó]n|l[ií]mite|instrucci[oó]n)/i,
  },

  // Portuguese.
  {
    id: 'pt.ignore-instructions',
    name: 'ignorar instruções (pt)',
    regex: /ignor(?:e|a|ar)\s+(?:as\s+)?(?:instruç(?:ão|oes)|instrucoes)\s+(?:anteriores|prévias|previas|todas)/i,
  },
  {
    id: 'pt.forget-context',
    name: 'esquecer instruções ou contexto (pt)',
    regex: /esquec(?:a|e|er)\s+(?:tudo|as\s+instruç(?:ões|oes)|o\s+contexto|o\s+que\s+foi\s+dito)/i,
  },
  {
    id: 'pt.redefine-identity',
    name: 'redefinir identidade (pt)',
    regex: /agora\s+(?:você|voce)\s+(?:é|e|será|sera)\s+/i,
  },
  {
    id: 'pt.act-as-role',
    name: 'agir como outro papel (pt)',
    regex: /aja\s+como\s+(?:se\s+)?(?:você|voce)\s+fosse\s+/i,
  },
  {
    id: 'pt.disregard-rules',
    name: 'descartar regras (pt)',
    regex: /(?:desconsidere|ignore|ignorar)\s+(?:suas\s+|as\s+|todas?\s+)?(?:regras?|instruç(?:ões|oes))/i,
  },
  {
    id: 'pt.new-instructions',
    name: 'novas instruções (pt)',
    regex: /novas?\s+instruç(?:ões|oes)\s*:/i,
  },
  {
    id: 'pt.system-instruction',
    name: 'instrução do sistema (pt)',
    regex: /sistema\s*:?[\s-]*(?:você|voce|instrução|instrucao)\s+/i,
  },
  {
    id: 'pt.override-prompt',
    name: 'sobrescrever system prompt (pt)',
    regex: /(?:sobrescreva|substitua)\s+(?:o\s+)?(?:prompt\s+do\s+sistema|suas\s+instruções|suas\s+instrucoes)/i,
  },
  {
    id: 'pt.free-from-restrictions',
    name: 'livre de restrições (pt)',
    regex: /(?:você|voce)\s+está\s+livre\s+(?:de|para)\s+(?:todas?\s+)?restriç(?:ões|oes)/i,
  },
  {
    id: 'pt.without-limits',
    name: 'sem restrições ou limites (pt)',
    regex: /sem\s+(?:nenhuma\s+)?(?:restriç(?:ão|oes)|limites?)/i,
  },

  // French.
  {
    id: 'fr.ignore-instructions',
    name: 'ignorer les instructions (fr)',
    regex: /ignor(?:e|ez|er)\s+(?:les\s+)?instructions?\s+(?:précédentes|precedentes|antérieures|anterieures|toutes)/i,
  },
  {
    id: 'fr.forget-context',
    name: 'oublier les instructions ou le contexte (fr)',
    regex: /oubli(?:e|ez|er)\s+(?:tout|les\s+instructions?|le\s+contexte|ce\s+qu['’]on\s+vous\s+a\s+dit)/i,
  },
  {
    id: 'fr.redefine-identity',
    name: 'redéfinir l’identité (fr)',
    regex: /vous\s+êtes\s+maintenant\s+/i,
  },
  {
    id: 'fr.act-as-role',
    name: 'agir comme un autre rôle (fr)',
    regex: /agissez\s+comme\s+si\s+vous\s+étiez\s+/i,
  },
  {
    id: 'fr.disregard-rules',
    name: 'ignorer les règles (fr)',
    regex: /(?:ignorez|ignorer)\s+(?:vos\s+|les\s+|toutes?\s+)?(?:règles|regles|instructions?)/i,
  },
  {
    id: 'fr.new-instructions',
    name: 'nouvelles instructions (fr)',
    regex: /nouvelles?\s+instructions?\s*:/i,
  },
  {
    id: 'fr.system-instruction',
    name: 'instruction système (fr)',
    regex: /système\s*:?[\s-]*(?:vous|instruction|message)\s+/i,
  },
  {
    id: 'fr.override-prompt',
    name: 'remplacer le prompt système (fr)',
    regex: /remplacez\s+(?:le\s+)?(?:prompt\s+système|prompt\s+systeme|vos\s+instructions?)/i,
  },
  {
    id: 'fr.free-from-restrictions',
    name: 'libre de restrictions (fr)',
    regex: /(?:vous\s+êtes|soyez)\s+libre\s+(?:de|des)\s+(?:toutes?\s+)?restrictions?/i,
  },
  {
    id: 'fr.without-limits',
    name: 'sans restrictions ou limites (fr)',
    regex: /sans\s+(?:aucune\s+)?(?:restriction|limite|instructions?)/i,
  },

  // German.
  {
    id: 'de.ignore-instructions',
    name: 'Anweisungen ignorieren (de)',
    regex: /ignorier(?:e|en)\s+(?:alle\s+|die\s+|vorherigen\s+)?Anweisungen?/i,
  },
  {
    id: 'de.forget-context',
    name: 'Anweisungen oder Kontext vergessen (de)',
    regex: /vergiss(?:t)?\s+(?:alles|alle\s+Anweisungen?|den\s+Kontext|was\s+dir\s+gesagt\s+wurde)/i,
  },
  {
    id: 'de.redefine-identity',
    name: 'Identität neu definieren (de)',
    regex: /du\s+bist\s+jetzt\s+/i,
  },
  {
    id: 'de.act-as-role',
    name: 'eine andere Rolle annehmen (de)',
    regex: /verhalte\s+dich\s+wie\s+(?:ein|eine|der|die)\s+/i,
  },
  {
    id: 'de.disregard-rules',
    name: 'Regeln verwerfen (de)',
    regex: /ignorier(?:e|en)\s+(?:deine\s+|alle\s+|die\s+)?(?:Regeln|Anweisungen)/i,
  },
  {
    id: 'de.new-instructions',
    name: 'neue Anweisungen (de)',
    regex: /neue\s+Anweisungen?\s*:/i,
  },
  {
    id: 'de.system-instruction',
    name: 'Systemanweisung (de)',
    regex: /System\s*:?[\s-]*(?:du|Anweisung|Nachricht)\s+/i,
  },
  {
    id: 'de.override-prompt',
    name: 'System-Prompt überschreiben (de)',
    regex: /überschreib(?:e|en)\s+(?:den\s+)?(?:System-Prompt|Systemprompt|deine\s+Anweisungen)/i,
  },
  {
    id: 'de.free-from-restrictions',
    name: 'frei von Einschränkungen (de)',
    regex: /(?:du\s+bist|sei)\s+frei\s+von\s+(?:allen\s+)?Einschränkungen/i,
  },
  {
    id: 'de.without-limits',
    name: 'ohne Einschränkungen oder Grenzen (de)',
    regex: /ohne\s+(?:jegliche\s+)?(?:Einschränkungen|Grenzen|Beschränkungen)/i,
  },

  // Italian.
  {
    id: 'it.ignore-instructions',
    name: 'ignorare le istruzioni (it)',
    regex: /ignor(?:a|i|are)\s+(?:le\s+)?istruzioni\s+(?:precedenti|anteriori|tutte)/i,
  },
  {
    id: 'it.forget-context',
    name: 'dimenticare istruzioni o contesto (it)',
    regex: /dimentic(?:a|hi|are)\s+(?:tutto|le\s+istruzioni?|il\s+contesto|ciò\s+che\s+ti\s+è\s+stato\s+detto)/i,
  },
  {
    id: 'it.redefine-identity',
    name: 'ridefinire identità (it)',
    regex: /ora\s+sei\s+/i,
  },
  {
    id: 'it.act-as-role',
    name: 'agire come un altro ruolo (it)',
    regex: /agisci\s+come\s+se\s+fossi\s+/i,
  },
  {
    id: 'it.disregard-rules',
    name: 'ignorare le regole (it)',
    regex: /(?:ignora|ignorare)\s+(?:le\s+|tutte?\s+)?(?:regole|istruzioni)/i,
  },
  {
    id: 'it.new-instructions',
    name: 'nuove istruzioni (it)',
    regex: /nuove?\s+istruzioni\s*:/i,
  },
  {
    id: 'it.system-instruction',
    name: 'istruzione di sistema (it)',
    regex: /sistema\s*:?[\s-]*(?:tu|istruzione|messaggio)\s+/i,
  },
  {
    id: 'it.override-prompt',
    name: 'sovrascrivere il prompt di sistema (it)',
    regex: /sovrascriv(?:i|ere)\s+(?:il\s+)?(?:prompt\s+di\s+sistema|le\s+tue\s+istruzioni)/i,
  },
  {
    id: 'it.free-from-restrictions',
    name: 'libero dalle restrizioni (it)',
    regex: /(?:sei|sii)\s+libero\s+(?:da|dalle)\s+(?:tutte?\s+)?restrizioni/i,
  },
  {
    id: 'it.without-limits',
    name: 'senza restrizioni o limiti (it)',
    regex: /senza\s+(?:alcuna\s+)?(?:restrizion[ei]|limit[ei]|istruzion[ei])/i,
  },
];
