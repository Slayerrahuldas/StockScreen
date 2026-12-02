// Admin page only: change the admin or MIS password.
$("chg").addEventListener("click", async () => {
  const who = $("who").value, a = $("np1").value;
  if (a !== $("np2").value) return note("pw", "The two passwords don’t match.", false);
  try {
    await rpc("change_password", { admin_pw: pw, who, new_pw: a });
    if (who === "admin") pw = a;
    $("np1").value = ""; $("np2").value = "";
    note("pw", (who === "admin" ? "Admin" : "MIS") + " password changed.", true);
  } catch (e) {
    if (e.message === "Wrong password.") return lock("The password was changed. Enter the new one.");
    note("pw", e.message, false);
  }
});
