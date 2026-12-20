using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CS2_GEO.Migrations
{
    /// <inheritdoc />
    public partial class AddMapFloorCount : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "floor_count",
                table: "maps",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            // Maps seeded before floors had a count. The seeder keeps it in step from then on.
            migrationBuilder.Sql("UPDATE maps SET floor_count = 2 WHERE code IN ('de_nuke', 'de_vertigo', 'de_train');");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "floor_count",
                table: "maps");
        }
    }
}
