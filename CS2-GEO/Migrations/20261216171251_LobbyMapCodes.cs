using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CS2_GEO.Migrations
{
    /// <inheritdoc />
    public partial class LobbyMapCodes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "map_code",
                table: "lobbies");

            migrationBuilder.AddColumn<List<string>>(
                name: "map_codes",
                table: "lobbies",
                type: "text[]",
                nullable: false,
                defaultValueSql: "'{}'");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "map_codes",
                table: "lobbies");

            migrationBuilder.AddColumn<string>(
                name: "map_code",
                table: "lobbies",
                type: "text",
                nullable: true);
        }
    }
}
