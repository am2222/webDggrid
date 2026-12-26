cmake_minimum_required(VERSION 3.20)
project(webdggrid CXX C)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# ── Build options ─────────────────────────────────────────────────────────
option(STANDALONE_WASM "Build as standalone WASM (no JS glue, for Python)" OFF)
option(DGGRID_DOUBLE_PRECISION
    "Compile DGGRID with double instead of long double (soft-float binary128 on wasm32; see cmake/DggridDoublePrecision.cmake)" ON)

# ── DGGRID v9 paths ───────────────────────────────────────────────────────
set(DGGRID_DIR "${CMAKE_SOURCE_DIR}/submodules/DGGRID")

# dglib/proj4lib come from the submodule, or from a double-precision copy of it
set(DGGRID_LIB_DIR "${DGGRID_DIR}/src/lib")
if(DGGRID_DOUBLE_PRECISION)
    include("${CMAKE_SOURCE_DIR}/cmake/DggridDoublePrecision.cmake")
    set(DGGRID_LIB_DIR "${CMAKE_BINARY_DIR}/dggrid-double")
    dggrid_double_precision_copy("${DGGRID_DIR}/src/lib" "${DGGRID_LIB_DIR}")
endif()

set(DGLIB_INC  "${DGGRID_LIB_DIR}/dglib/include")
set(DGLIB_LIB  "${DGGRID_LIB_DIR}/dglib/lib")
set(PROJ4_INC  "${DGGRID_LIB_DIR}/proj4lib/include")
set(PROJ4_LIB  "${DGGRID_LIB_DIR}/proj4lib/lib")
# shapefil.h lives at shapelib/include/shapelib/shapefil.h.
# dglib headers use  #include <shapefil.h>       → needs .../include/shapelib
# shapelib .c files use #include "shapelib/shapefil.h" → needs .../include
set(SHAPE_INC  "${DGGRID_DIR}/src/lib/shapelib/include/shapelib"
               "${DGGRID_DIR}/src/lib/shapelib/include")
set(SHAPE_LIB  "${DGGRID_DIR}/src/lib/shapelib/lib")

# ── IGEO7 / Z7 paths (from allixender/igeo7_duckdb submodule) ──────────────
# We compile only the upstream Z7 C++ core — the DuckDB extension glue
# (src/igeo7_extension.cpp) is intentionally excluded.
set(IGEO7_DIR "${CMAKE_SOURCE_DIR}/submodules/igeo7_duckdb")
set(IGEO7_Z7_INC "${IGEO7_DIR}/src")
set(IGEO7_Z7_SOURCES
    "${IGEO7_DIR}/src/z7/library.cpp"
    "${IGEO7_DIR}/src/auth/authalic.cpp"
)

# ── Source files ──────────────────────────────────────────────────────────
file(GLOB DGLIB_SOURCES  "${DGLIB_LIB}/*.cpp")
file(GLOB PROJ4_SOURCES  "${PROJ4_LIB}/*.cpp")
file(GLOB SHAPE_SOURCES  "${SHAPE_LIB}/*.c")

set(WRAPPER_SOURCES
    "${CMAKE_SOURCE_DIR}/src-cpp/dggrid_transform.cpp"
    "${CMAKE_SOURCE_DIR}/src-cpp/webdggrid.cpp"
    "${CMAKE_SOURCE_DIR}/src-cpp/igeo7_bindings.cpp"
)

# ── Target ────────────────────────────────────────────────────────────────
add_executable(libdggrid
    ${DGLIB_SOURCES}
    ${PROJ4_SOURCES}
    ${SHAPE_SOURCES}
    ${IGEO7_Z7_SOURCES}
    ${WRAPPER_SOURCES}
)

target_include_directories(libdggrid PRIVATE
    "${DGLIB_INC}"
    "${PROJ4_INC}"
    "${SHAPE_INC}"
    "${IGEO7_Z7_INC}"
    "${CMAKE_SOURCE_DIR}/src-cpp"
)

# DGGRIDR is dglib's switch for running inside a host process: a fatal error
# throws DgException instead of calling exit(), so JS gets the message. It also
# makes DgBase.h include <Rcpp.h>, which src-cpp/dglib-exceptions stands in for.
# C++ only: shapelib's C files need no change. Its header, which dglib includes,
# then wants <R_ext/Print.h>, so that is stood in for too.
target_compile_definitions(libdggrid PRIVATE "$<$<COMPILE_LANGUAGE:CXX>:DGGRIDR>")
target_include_directories(libdggrid PRIVATE "${CMAKE_SOURCE_DIR}/src-cpp/dglib-exceptions")

# ── Emscripten-specific configuration ─────────────────────────────────────
if(EMSCRIPTEN)
    # Produce libdggrid.js + libdggrid.wasm (no HTML wrapper)
    set_target_properties(libdggrid PROPERTIES SUFFIX ".js")

    set(EM_LINK_FLAGS
        "-lembind"
        "-sEXPORT_NAME=libdggrid"
        "-sEXPORTED_FUNCTIONS=_main"
        "-sEXPORTED_RUNTIME_METHODS=ccall,cwrap"
        "-sASSERTIONS=0"
        "-sINVOKE_RUN=0"
        "-sALLOW_MEMORY_GROWTH=1"
        "-sWASM=1"
        "-sENVIRONMENT=webview"
        "-sFILESYSTEM=0"
        "-sMINIMAL_RUNTIME=0"
        "-sMODULARIZE=1"
        "-sEXPORT_ES6=1"
        "-sIGNORE_CLOSURE_COMPILER_ERRORS=0"
        "-sBINARYEN_ASYNC_COMPILATION=1"
        "-sDYNAMIC_EXECUTION=0"
        # Module options the glue reads. The JS build embeds the WASM and passes
        # it as Module.wasmBinary; Emscripten 6.0.2+ ignores options not listed
        # here, and without wasmBinary it would fetch libdggrid.wasm, which the
        # package does not ship. The rest keep consumer hooks working.
        "-sINCOMING_MODULE_JS_API=wasmBinary,locateFile,print,printErr,onAbort,onRuntimeInitialized"
    )

    if(STANDALONE_WASM)
        list(APPEND EM_LINK_FLAGS "-sSTANDALONE_WASM=1")
    else()
        # C++ exceptions carry the wrapper's error messages to JS (read with
        # getExceptionMessage). Without -fexceptions, Emscripten 6 turns every
        # throw into "Aborted(undefined)". JS-based exceptions need the JS glue,
        # so the standalone build keeps them off.
        target_compile_options(libdggrid PRIVATE "-fexceptions")
        list(APPEND EM_LINK_FLAGS "-fexceptions")
    endif()

    target_link_options(libdggrid PRIVATE ${EM_LINK_FLAGS})

    # Optimisation — Release: -O3, Debug: -O1 with source maps
    target_compile_options(libdggrid PRIVATE
        "$<$<CONFIG:Release>:-O3>"
        "$<$<CONFIG:Debug>:-O1;-gsource-map>"
    )
    target_link_options(libdggrid PRIVATE
        "$<$<CONFIG:Debug>:-gsource-map;--source-map-base ./>"
    )
endif()
