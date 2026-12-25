/* Starts Python as an ordinary program. python.org gives Android only the library. */
#include <Python.h>

int main(int argc, char **argv) { return Py_BytesMain(argc, argv); }
