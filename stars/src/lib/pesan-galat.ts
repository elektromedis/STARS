/** Penolakan yang ditulis aplikasi sendiri = `Error` polos. Galat pustaka punya nama lain (Prisma, TypeError) atau kode (jaringan, MySQL, berkas):
 *  pesannya bisa memuat alamat server, akun, atau jalur berkas, jadi hanya boleh masuk catatan server. */
export const pesanSendiri = (e: unknown): e is Error => e instanceof Error && e.name === "Error" && !["code", "errno", "syscall", "sqlState"].some((k) => k in e) && !e.cause;
