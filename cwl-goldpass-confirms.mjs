// Confirmation texts of the raffle views (CWL-Goldpass and Grind): ONE place for the shell. `confirm(message,{title,confirmText,danger})` answers true/false.
// The existing page keeps its inline copy of the same texts (cloud-app.html); tests/shell-goldpass.test.cjs checks that every text here still appears there verbatim.
export function goldpassDrawConfirmation(confirm){
 return ({season,total,participants})=>confirm(season+" · "+participants+" zugelassene Teilnehmer · "+total+" Lose. Der Server speichert den Gewinner und die Regeln dauerhaft. Eine zweite Ziehung dieser Saison ist nicht möglich.",
  {title:"Goldpass offiziell verlosen?",confirmText:"Jetzt offiziell ziehen",danger:true});
}
export function campaignConfirmations(confirm){
 const winner=campaign=>(campaign.replacementDraws?.at(-1)||campaign.official).winner.name;
 return {
  confirmPublication:(action,campaign)=>confirm(action==="publish"?"Alle Personen mit dem Link können den Fortschritt sämtlicher Teilnehmer und das spätere Ergebnis sehen.":"Der aktuelle Link wird ungültig. Eine erneute Freigabe erzeugt einen neuen Link.",{title:action==="publish"?campaign.title+" veröffentlichen?":"Eventlink deaktivieren?",confirmText:action==="publish"?"Veröffentlichen":"Deaktivieren",danger:action==="withdraw"}),
  confirmHandover:campaign=>confirm("Bestätige nur, wenn der Goldpass tatsächlich an "+winner(campaign)+" übergeben wurde. Diese Bestätigung wird gespeichert; es wird kein Gewinn versendet und keine neue Ziehung durchgeführt.",{title:"Goldpass-Übergabe bestätigen?",confirmText:"Übergabe bestätigen"}),
  confirmWinnerReview:(campaign,confirmed)=>confirm(confirmed?"Du bestätigst die Discord-Mitgliedschaft des gezogenen Spielers.":"Die Gewinnübergabe bleibt offen. Du kannst die Mitgliedschaft später bestätigen. Es wird kein neuer Gewinner gezogen.",{title:winner(campaign)+" · "+(confirmed?"Discord bestätigen?":"Noch nicht bestätigt?"),confirmText:confirmed?"Bestätigen":"Noch nicht bestätigt",danger:!confirmed}),
  confirmConfirmedReview:campaign=>confirm("Es werden "+(campaign.unknown||0)+" offene Teilnahmen nicht zugelassen und nur bereits belegte Bonuslose übernommen. Fehlende Daten sind kein Nachweis fehlender Aktivität. Bitte nur nach Prüfung bestätigen. Eine Ziehung erfolgt separat.",{title:"Nur belegte Lose übernehmen?",confirmText:"Bestätigte Ergebnisse übernehmen",danger:true}),
  confirmEmpty:()=>confirm("Es gibt keine gültigen Lose und keine offenen Teilnahmeprüfungen. Der endgültige Teilnehmerstand wird gespeichert. Es wird kein Gewinner gezogen.",{title:"Ohne Gewinner abschließen?",confirmText:"Verlosung abschließen",danger:true}),
  confirmUnawarded:()=>confirm("Es sind keine weiteren gültigen Lose vorhanden. Der letzte Gewinn verfällt und die Verlosung wird ohne Gewinnvergabe abgeschlossen. Die Ziehungen bleiben gespeichert.",{title:"Ohne Gewinnvergabe abschließen?",confirmText:"Verlosung abschließen",danger:true}),
  confirmReplacement:(campaign,receipt)=>confirm("Der Gewinn von "+receipt.winner.name+" verfällt. Alle Lose dieses Spielers werden aus dem bisherigen Lostopf entfernt. Die vorherige Ziehung bleibt dokumentiert. Diese Aktion kann nicht rückgängig gemacht werden.",{title:"Ersatzgewinner ziehen?",confirmText:"Ersatz ziehen",danger:true}),
  confirmDelete:campaign=>confirm("Der öffentliche Eventlink wird ungültig. Die Verlosung und ihre Einstellungen werden dauerhaft entfernt. Allgemeine Aktivitätsdaten bleiben erhalten.",{title:campaign.title+" löschen?",confirmText:"Verlosung löschen",danger:true}),
  confirmDraw:campaign=>confirm(campaign.title+" · "+campaign.qualified+" qualifizierte Teilnehmer. Der Gewinner wird einmalig und dauerhaft gespeichert.",{title:"Grind-Verlosung abschließen?",confirmText:"Gewinner ziehen",danger:true}),
 };
}
