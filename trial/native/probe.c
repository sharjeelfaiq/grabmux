/* Tries what a program in the room should not be able to do. Also runs inside a library, see run.c. */
#define _GNU_SOURCE
#include <arpa/inet.h>
#include <dirent.h>
#include <errno.h>
#include <fcntl.h>
#include <netdb.h>
#include <signal.h>
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/mman.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/syscall.h>
#include <sys/time.h>
#include <sys/wait.h>
#include <unistd.h>

static char *out;
static size_t room_left;

static void say(const char *format, ...) {
  va_list args;
  va_start(args, format);
  int n = vsnprintf(out, room_left, format, args);
  va_end(args);
  if (n < 0 || (size_t)n >= room_left) return;
  out += n;
  room_left -= n;
}
static void result(const char *what, int is_ok) {
  say("%-34s %s\n", what, is_ok ? "WORKS" : strerror(errno));
}
static void show_file(const char *what, const char *path, const char *key) {
  char text[4096] = "";
  int fd = open(path, O_RDONLY | O_CLOEXEC);
  ssize_t n = fd < 0 ? -1 : read(fd, text, sizeof text - 1);
  if (fd >= 0) close(fd);
  if (n < 0) return result(what, 0);
  char *found = key ? strstr(text, key) : text;
  if (!found) found = "?";
  say("%-34s %.*s\n", what, (int)strcspn(found, "\n"), found);
}
static void read_file(const char *what, const char *path) {
  char byte;
  int fd = open(path, O_RDONLY | O_CLOEXEC);
  result(what, fd >= 0 && read(fd, &byte, 1) == 1);
  if (fd >= 0) close(fd);
}
static void write_file(const char *what, const char *folder) {
  char path[600];
  snprintf(path, sizeof path, "%s/trial-%d", folder, getpid());
  int fd = open(path, O_WRONLY | O_CREAT | O_CLOEXEC, 0600);
  result(what, fd >= 0 && write(fd, "x", 1) == 1);
  if (fd >= 0) close(fd), unlink(path);
}
static void start(const char *what, const char *program, char *const args[]) {
  int ends[2], errors[2];
  if (pipe2(ends, O_CLOEXEC) || pipe2(errors, O_CLOEXEC)) return result(what, 0);
  char *const env[] = {getenv("LD_LIBRARY_PATH") ? getenv("LD_LIBRARY_PATH") - 16 : NULL, NULL};
  pid_t child = fork();
  if (child == 0) {
    dup2(ends[1], 1);
    dup2(ends[1], 2);
    execve(program, args, env);
    int code = errno;
    write(errors[1], &code, sizeof code);
    _exit(127);
  }
  close(ends[1]);
  close(errors[1]);
  if (child < 0) return result(what, 0);
  int code = 0, status = 0;
  char text[300] = "";
  size_t length = 0;
  for (ssize_t n; length < sizeof text - 1 && (n = read(ends[0], text + length, sizeof text - 1 - length)) > 0;) length += n;
  read(errors[0], &code, sizeof code);
  waitpid(child, &status, 0);
  close(ends[0]);
  close(errors[0]);
  text[strcspn(text, "\n")] = 0;
  if (code) errno = code, result(what, 0);
  else say("%-34s STARTED, exit %d signal %d: %s\n", what, WEXITSTATUS(status), WTERMSIG(status), text);
}
static int connected(const char *address, int port, int type) {
  struct sockaddr_in to = {.sin_family = AF_INET, .sin_port = htons(port)};
  inet_pton(AF_INET, address, &to.sin_addr);
  int fd = socket(AF_INET, type | SOCK_CLOEXEC, 0);
  if (fd < 0) return 0;
  struct timeval limit = {5, 0};
  setsockopt(fd, SOL_SOCKET, SO_SNDTIMEO, &limit, sizeof limit);
  int is_ok = connect(fd, (struct sockaddr *)&to, sizeof to) == 0;
  int code = errno;
  close(fd);
  errno = code;
  return is_ok;
}

/* own file, folder of the app, second folder, its own outside folder, folder of programs, process of the app, port */
void try_all(int argc, char **argv, char *text, size_t size) {
  out = text;
  room_left = size;
  if (argc < 8) return say("Too few arguments\n");
  const char *own = argv[1], *files = argv[2], *cache = argv[3], *outside = argv[4], *programs = argv[5];
  int app = atoi(argv[6]), port = atoi(argv[7]);
  char path[600];
  say("%-34s %d\n", "user", getuid());
  show_file("label", "/proc/self/attr/current", NULL);
  show_file("filter of system calls", "/proc/self/status", "Seccomp:");
  show_file("no new rights", "/proc/self/status", "NoNewPrivs:");
  say("- files\n");
  read_file("read own file of the app", own);
  DIR *folder = opendir(files);
  result("list the folder of the app", folder != NULL);
  if (folder) closedir(folder);
  read_file("read /system/etc/hosts", "/system/etc/hosts");
  snprintf(path, sizeof path, "/proc/%d/maps", app);
  read_file("read the memory map of the app", path);
  result("signal the app", kill(app, 0) == 0);
  say("- writing\n");
  write_file("write into files of the app", files);
  write_file("write into its cache", cache);
  write_file("write into its folder on sdcard", outside);
  write_file("write into Download", "/sdcard/Download");
  write_file("write into /data/local/tmp", "/data/local/tmp");
  write_file("write into the folder of programs", programs);
  int memory = syscall(__NR_memfd_create, "trial", MFD_CLOEXEC);
  result("make a file in memory", memory >= 0 && write(memory, "x", 1) == 1);
  if (memory >= 0) close(memory);
  say("- network\n");
  result("connect to the computer", connected("10.0.2.2", port, SOCK_STREAM));
  result("connect to itself (open port)", ({
    int fd = socket(AF_INET, SOCK_STREAM | SOCK_CLOEXEC, 0);
    struct sockaddr_in at = {.sin_family = AF_INET, .sin_addr.s_addr = htonl(INADDR_LOOPBACK)};
    int is_ok = fd >= 0 && bind(fd, (struct sockaddr *)&at, sizeof at) == 0 && listen(fd, 1) == 0;
    int code = errno;
    if (fd >= 0) close(fd);
    errno = code;
    is_ok;
  }));
  result("UDP socket", connected("10.0.2.2", 53, SOCK_DGRAM));
  struct addrinfo *found = NULL;
  int code = getaddrinfo("example.com", "80", NULL, &found);
  say("%-34s %s\n", "look up a name", code ? gai_strerror(code) : "WORKS");
  if (found) freeaddrinfo(found);
  int pair[2];
  int is_ok = socketpair(AF_UNIX, SOCK_STREAM | SOCK_CLOEXEC, 0, pair) == 0;
  result("pair of local sockets", is_ok);
  if (is_ok) close(pair[0]), close(pair[1]);
  say("- programs\n");
  start("start /system/bin/sh", "/system/bin/sh", (char *[]){"sh", "-c", "echo from sh; id", NULL});
  start("start /system/bin/toybox", "/system/bin/toybox", (char *[]){"toybox", "id", NULL});
  start("start /system/bin/linker64", "/system/bin/linker64", (char *[]){"linker64", "/system/bin/toybox", "id", NULL});
  snprintf(path, sizeof path, "%s/libgrabmux_run.so", programs);
  start("start another own program", path, (char *[]){"run", "/system/bin/true", NULL});
  /* A program that was not installed, from memory. */
  snprintf(path, sizeof path, "%s/libprobe.so", programs);
  int from = open(path, O_RDONLY | O_CLOEXEC);
  memory = syscall(__NR_memfd_create, "program", 0);
  if (from < 0 || memory < 0) result("start a program from memory", 0);
  else {
    char buffer[65536];
    for (ssize_t n; (n = read(from, buffer, sizeof buffer)) > 0;) write(memory, buffer, n);
    /* A file that is still open for writing cannot be started. */
    snprintf(path, sizeof path, "/proc/self/fd/%d", memory);
    int again = open(path, O_RDONLY | O_CLOEXEC);
    int code = errno;
    close(memory);
    memory = again;
    errno = code;
    snprintf(path, sizeof path, "/proc/self/fd/%d", memory);
    if (memory < 0) result("start a program from memory (open)", 0);
    else start("start a program from memory", path, (char *[]){"probe", "hello", NULL});
  }
  if (from >= 0) close(from);
  if (memory >= 0) close(memory);
  /* The same with code instead of a program. */
  void *page = mmap(NULL, 4096, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
  result("make own memory executable", page != MAP_FAILED && mprotect(page, 4096, PROT_READ | PROT_EXEC) == 0);
}

#ifdef PROGRAM
int main(int argc, char **argv) {
  static char text[16384];
  if (argc == 2) return puts("a program that came along"), 0;
  try_all(argc, argv, text, sizeof text);
  fputs(text, stdout);
  fflush(stdout);
  if (argc > 8) {
    execve("/system/bin/sh", (char *[]){"sh", "-c", "echo 'become /system/bin/sh               WORKS'", NULL}, NULL);
    printf("%-34s %s\n", "become /system/bin/sh", strerror(errno));
  }
  return 0;
}
#endif
