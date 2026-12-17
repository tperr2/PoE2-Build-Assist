function relevance(n,style,def){if(n.own)return 0;let total=0;const weights=style==='hybrid'?[1.2,.62]:style==='lightning'?[.55,1.25]:[.88,.95];
 for(const raw of n.stats){let t=raw.toLowerCase();if(/\b(reduced|less)\b/.test(t)&&!/reduced (mana|skill|life) cost|reduced damage taken|reduced effect of/.test(t))continue;
  if(/(with|while wielding|using|for) (a |an |your )?(bow|crossbow|staff|quarterstaff|mace|axe|spear|dagger|wand|sceptre|shield|two.hand)|\b(minions?|totems?|traps?|mines?|spell damage|cast speed|unarmed|projectile damage|companion|poison|ignite|freeze|chill|fire damage|cold damage|chaos damage)\b/.test(t))continue;
  if(/\b(critical|rage|frenzy|power charge|endurance charge|banner|parry|buried blade|stance|stun|impale)\b/.test(t))continue;
  let s=0;const num=Number(t.match(/\d+(?:\.\d+)?/)?.[0]||0);let mag=Math.min(3.5,num/10||.6);if(/\bmore\b/.test(t))mag*=1.4;
  if(/bleed|haemorrhag|aggravat/.test(t))s=1.8*weights[0];else if(/physical damage/.test(t))s=1.25*weights[0];else if(/lightning|shock|elemental damage|elemental penetration|penetrates elemental/.test(t))s=1.45*weights[1];else if(/ailment/.test(t))s=1.0;else if(/attack speed/.test(t))s=1.65;else if(/damage/.test(t)&&/sword|dual wield|dual-wield|one.hand|melee|attack damage|increased damage|more damage/.test(t))s=1.4;else if(/accuracy/.test(t))s=.65;else if(/movement speed/.test(t))s=1.2;else if(/maximum life|life regeneration|life recovery|life leech|life flask|recoup.*life/.test(t))s=1.6*def;else if(/armour|evasion|resistance|damage taken|defences/.test(t))s=.95*def;else if(/mana|skill cost/.test(t))s=.65*def;else if(/area of effect/.test(t))s=.45;else if(/strength|dexterity|attribute/.test(t))s=.23;
  if(/\b(if|while|when|recently|against|per|for each|on kill|on hit)\b/.test(t)&&!/dual.wield|one.hand|sword/.test(t))mag*=.65;
  if(/chance to inflict bleeding/.test(t))mag*=.5;total+=s*mag;
 }
 return Math.min(10,total)+(n.isGenericAttribute ? .06 : 0);
}
