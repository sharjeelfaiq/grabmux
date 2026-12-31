/* Starts a program that keeps chosen open files. Java's own way closes all of them. */
#define _GNU_SOURCE
#include <errno.h>
#include <fcntl.h>
#include <jni.h>
#include <poll.h>
#include <signal.h>
#include <stdlib.h>
#include <string.h>
#include <sys/syscall.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>

void try_all(int argc, char **argv, char *text, size_t size);

static char **strings(JNIEnv *env, jobjectArray from, int *count) {
  *count = (*env)->GetArrayLength(env, from);
  char **list = calloc(*count + 1, sizeof *list);
  for (int i = 0; i < *count; i++) {
    jstring one = (*env)->GetObjectArrayElement(env, from, i);
    const char *text = (*env)->GetStringUTFChars(env, one, NULL);
    list[i] = strdup(text);
    (*env)->ReleaseStringUTFChars(env, one, text);
    (*env)->DeleteLocalRef(env, one);
  }
  return list;
}
static void release(char **list) {
  for (char **one = list; *one; one++) free(*one);
  free(list);
}
static long long now(void) {
  struct timespec t;
  clock_gettime(CLOCK_MONOTONIC, &t);
  return t.tv_sec * 1000000000LL + t.tv_nsec;
}

/* said: how it ended (over 1000: a signal, -1: too slow), the error of the start, nanoseconds */
JNIEXPORT jbyteArray JNICALL Java_app_grabmux_trial_Work_run(JNIEnv *env, jclass type, jobjectArray args,
    jobjectArray around, jintArray kept, jint input, jint limit_ms, jlongArray said) {
  int argc, envc, keep = (*env)->GetArrayLength(env, kept);
  char **argv = strings(env, args, &argc), **envp = strings(env, around, &envc);
  jint *fds = (*env)->GetIntArrayElements(env, kept, NULL);
  jlong end[3] = {-1, 0, 0};
  int ends[2], errors[2];
  pipe2(ends, O_CLOEXEC);
  pipe2(errors, O_CLOEXEC);
  long long began = now();
  pid_t child = fork();
  if (child == 0) {
    dup2(input >= 0 ? input : open("/dev/null", O_RDONLY), 0);
    dup2(ends[1], 1);
    dup2(ends[1], 2);
    for (int fd = 3; fd < 1024; fd++) {
      int is_kept = fd == errors[1];
      for (int i = 0; i < keep; i++) if (fds[i] == fd) is_kept = 1, fcntl(fd, F_SETFD, 0);
      if (!is_kept) syscall(__NR_close, fd); /* without the checks of the C library */
    }
    setsid();
    execve(argv[0], argv, envp);
    int code = errno;
    write(errors[1], &code, sizeof code);
    _exit(127);
  }
  if (child < 0) end[1] = errno;
  close(ends[1]);
  close(errors[1]);
  static const size_t MAX = 60000;
  char *text = malloc(MAX);
  size_t length = 0;
  int code = 0, status = 0, is_slow = 0;
  while (child > 0) {
    long long left = limit_ms - (now() - began) / 1000000;
    struct pollfd one = {ends[0], POLLIN, 0};
    if (left <= 0 || poll(&one, 1, left) <= 0) {
      is_slow = 1;
      kill(-child, SIGKILL);
      kill(child, SIGKILL);
      break;
    }
    char part[4096];
    ssize_t n = read(ends[0], part, sizeof part);
    if (n <= 0) break;
    if (length + n < MAX) memcpy(text + length, part, n), length += n;
  }
  if (child > 0) {
    waitpid(child, &status, 0);
    end[2] = now() - began;
    if (read(errors[0], &code, sizeof code) == sizeof code) end[1] = code;
    end[0] = is_slow ? -1 : WIFSIGNALED(status) ? 1000 + WTERMSIG(status) : WEXITSTATUS(status);
  }
  close(ends[0]);
  close(errors[0]);
  (*env)->SetLongArrayRegion(env, said, 0, 3, end);
  jbyteArray answer = (*env)->NewByteArray(env, length);
  (*env)->SetByteArrayRegion(env, answer, 0, length, (jbyte *)text);
  free(text);
  (*env)->ReleaseIntArrayElements(env, kept, fds, JNI_ABORT);
  release(argv);
  release(envp);
  return answer;
}

/* The same tries by code in the process itself, which is what a library could do. */
JNIEXPORT jstring JNICALL Java_app_grabmux_trial_Work_tryInside(JNIEnv *env, jclass type, jobjectArray args) {
  int argc;
  char **argv = strings(env, args, &argc);
  static char text[16384];
  text[0] = 0;
  try_all(argc, argv, text, sizeof text);
  release(argv);
  return (*env)->NewStringUTF(env, text);
}
