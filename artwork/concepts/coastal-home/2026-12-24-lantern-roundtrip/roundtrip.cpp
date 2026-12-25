// Driver for Niantic SPZ v2.1.0. Both file formats have explicit axis conventions.
#include "load-spz.h"
#include <chrono>
#include <iostream>

int main(int argc, char **argv) {
    if (argc != 2) return 1;
    const std::string base(argv[1]);
    constexpr auto frame = spz::CoordinateSystem::RUB;
    const auto src = spz::loadSplatFromPly(base + ".ply", {frame});
    if (src.numPoints == 0 || src.shDegree != 0) return 2;
    const auto start = std::chrono::steady_clock::now();
    if (!spz::saveSpz(src, {frame}, base + ".spz")) return 3;
    const auto middle = std::chrono::steady_clock::now();
    const auto dst = spz::loadSpz(base + ".spz", {frame});
    const auto end = std::chrono::steady_clock::now();
    if (src.numPoints != dst.numPoints || dst.shDegree != 0) return 4;
    if (!spz::saveSplatToPly(dst, {frame}, base + "-decoded.ply")) return 5;
    using ms = std::chrono::duration<double, std::milli>;
    std::cout << src.numPoints << " splats. Encode and decode with file I/O in ms "
              << ms(middle - start).count() << " " << ms(end - middle).count() << "\n";
}
