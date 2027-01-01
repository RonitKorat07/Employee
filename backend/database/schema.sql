-- ============================================
-- EmployeeDB: Role & User Tables + Stored Procedures
-- No Foreign Keys
-- ============================================

USE EmployeeDB;
GO

-- 1. Remove old unused tables (if present)
IF OBJECT_ID('dbo.employees', 'U') IS NOT NULL
  DROP TABLE dbo.employees;
GO

IF OBJECT_ID('dbo.users', 'U') IS NOT NULL
  DROP TABLE dbo.users;
GO

-- Drop existing SPs if re-running script
IF OBJECT_ID('dbo.sp_department', 'P') IS NOT NULL
  DROP PROCEDURE dbo.sp_department;
GO

IF OBJECT_ID('dbo.sp_role', 'P') IS NOT NULL
  DROP PROCEDURE dbo.sp_role;
GO

IF OBJECT_ID('dbo.sp_user', 'P') IS NOT NULL
  DROP PROCEDURE dbo.sp_user;
GO

-- ============================================
-- 2. Tables (No Foreign Key)
-- ============================================

IF OBJECT_ID('dbo.role', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.role (
    id INT IDENTITY(1,1) PRIMARY KEY,
    name NVARCHAR(100) NOT NULL UNIQUE,
    active BIT NOT NULL DEFAULT 1,
    createdat DATETIME2 NOT NULL DEFAULT GETDATE(),
    updatedat DATETIME2 NULL
  );

  INSERT INTO dbo.role (name, active)
  VALUES ('employee', 1), ('hr', 1);
END
GO

IF OBJECT_ID('dbo.department', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.department (
    id INT IDENTITY(1,1) PRIMARY KEY,
    name NVARCHAR(100) NOT NULL UNIQUE,
    description NVARCHAR(300) NULL,
    isactive BIT NOT NULL DEFAULT 1,
    createdat DATETIME2 NOT NULL DEFAULT GETDATE(),
    updatedat DATETIME2 NULL
  );

  INSERT INTO dbo.department (name, description, isactive)
  VALUES
    ('Human Resources', 'People operations, hiring, leaves, and employee relations.', 1),
    ('Engineering', 'Software development, QA, and technical infrastructure.', 1),
    ('Design', 'Product design, UI/UX research, and branding.', 1),
    ('Sales & Marketing', 'Business growth, client acquisition, and brand campaigns.', 1),
    ('Finance', 'Accounting, payroll, budgeting, and compliance.', 1);
END
GO

IF OBJECT_ID('dbo.[user]', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.[user] (
    id INT IDENTITY(1,1) PRIMARY KEY,
    name NVARCHAR(100) NOT NULL,
    email NVARCHAR(150) NOT NULL UNIQUE,
    password NVARCHAR(255) NOT NULL,
    roleid INT NOT NULL DEFAULT 1, -- Defaults to 'employee' role (id = 1)
    departmentid INT NULL,
    joiningdate DATE NULL,
    dob DATE NULL,
    isactive BIT NOT NULL DEFAULT 1,
    refreshtoken NVARCHAR(500) NULL,
    createdat DATETIME2 NOT NULL DEFAULT GETDATE(),
    updatedat DATETIME2 NULL
  );
END
ELSE
BEGIN
  IF COL_LENGTH('dbo.[user]', 'refreshtoken') IS NULL
  BEGIN
    ALTER TABLE dbo.[user]
    ADD refreshtoken NVARCHAR(500) NULL;
  END

  IF COL_LENGTH('dbo.[user]', 'departmentid') IS NULL
  BEGIN
    ALTER TABLE dbo.[user]
    ADD departmentid INT NULL;
  END

  IF COL_LENGTH('dbo.[user]', 'joiningdate') IS NULL
  BEGIN
    ALTER TABLE dbo.[user]
    ADD joiningdate DATE NULL;
  END

  IF COL_LENGTH('dbo.[user]', 'phone') IS NOT NULL
  BEGIN
    ALTER TABLE dbo.[user]
    DROP COLUMN phone;
  END

  IF COL_LENGTH('dbo.[user]', 'designation') IS NOT NULL
  BEGIN
    ALTER TABLE dbo.[user]
    DROP COLUMN designation;
  END
END
GO

-- ============================================
-- 2b. Stored Procedure: dbo.sp_department
-- @qtype: 'INSERT_UPDATE' | 'SELECT' | 'DELETE'
-- ============================================
CREATE PROCEDURE dbo.sp_department
  @qtype NVARCHAR(50),
  @id INT = NULL,
  @name NVARCHAR(100) = NULL,
  @description NVARCHAR(300) = NULL,
  @isactive BIT = 1,
  @includeinactive BIT = 1
AS
BEGIN
  SET NOCOUNT ON;

  IF @qtype = 'INSERT_UPDATE'
  BEGIN
    DECLARE @cleanDeptName NVARCHAR(100) = LTRIM(RTRIM(ISNULL(@name, '')));
    DECLARE @cleanDeptDesc NVARCHAR(300) = NULLIF(LTRIM(RTRIM(ISNULL(@description, ''))), '');

    IF @cleanDeptName = ''
    BEGIN
      RAISERROR('Department name is required.', 16, 1);
      RETURN;
    END

    IF @id IS NULL OR @id = 0
    BEGIN
      IF EXISTS (SELECT 1 FROM dbo.department WHERE LOWER(name) = LOWER(@cleanDeptName))
      BEGIN
        RAISERROR('Department name already exists.', 16, 1);
        RETURN;
      END

      INSERT INTO dbo.department (name, description, isactive, createdat)
      VALUES (@cleanDeptName, @cleanDeptDesc, ISNULL(@isactive, 1), GETDATE());

      DECLARE @newDeptId INT = SCOPE_IDENTITY();

      SELECT
        d.id,
        d.name,
        d.description,
        d.isactive,
        COUNT(u.id) AS employeecount,
        ISNULL(SUM(CASE WHEN u.isactive = 1 THEN 1 ELSE 0 END), 0) AS activeemployeecount,
        d.createdat,
        d.updatedat
      FROM dbo.department d
      LEFT JOIN dbo.[user] u ON u.departmentid = d.id
      WHERE d.id = @newDeptId
      GROUP BY d.id, d.name, d.description, d.isactive, d.createdat, d.updatedat;
    END
    ELSE
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM dbo.department WHERE id = @id)
      BEGIN
        RAISERROR('Department not found.', 16, 1);
        RETURN;
      END

      IF EXISTS (
        SELECT 1
        FROM dbo.department
        WHERE LOWER(name) = LOWER(@cleanDeptName)
          AND id <> @id
      )
      BEGIN
        RAISERROR('Department name already exists.', 16, 1);
        RETURN;
      END

      UPDATE dbo.department
      SET name = @cleanDeptName,
          description = @cleanDeptDesc,
          isactive = ISNULL(@isactive, isactive),
          updatedat = GETDATE()
      WHERE id = @id;

      SELECT
        d.id,
        d.name,
        d.description,
        d.isactive,
        COUNT(u.id) AS employeecount,
        ISNULL(SUM(CASE WHEN u.isactive = 1 THEN 1 ELSE 0 END), 0) AS activeemployeecount,
        d.createdat,
        d.updatedat
      FROM dbo.department d
      LEFT JOIN dbo.[user] u ON u.departmentid = d.id
      WHERE d.id = @id
      GROUP BY d.id, d.name, d.description, d.isactive, d.createdat, d.updatedat;
    END
    RETURN;
  END

  IF @qtype = 'SELECT'
  BEGIN
    SELECT
      d.id,
      d.name,
      d.description,
      d.isactive,
      COUNT(u.id) AS employeecount,
      ISNULL(SUM(CASE WHEN u.isactive = 1 THEN 1 ELSE 0 END), 0) AS activeemployeecount,
      d.createdat,
      d.updatedat
    FROM dbo.department d
    LEFT JOIN dbo.[user] u ON u.departmentid = d.id
    WHERE (@includeinactive = 1 OR d.isactive = 1)
      AND (@id IS NULL OR @id = 0 OR d.id = @id)
    GROUP BY d.id, d.name, d.description, d.isactive, d.createdat, d.updatedat
    ORDER BY d.name ASC;
    RETURN;
  END

  IF @qtype = 'DELETE'
  BEGIN
    IF NOT EXISTS (SELECT 1 FROM dbo.department WHERE id = @id)
    BEGIN
      RAISERROR('Department not found.', 16, 1);
      RETURN;
    END

    IF EXISTS (SELECT 1 FROM dbo.[user] WHERE departmentid = @id)
    BEGIN
      RAISERROR('Cannot delete department because employees are assigned to it. Reassign employees or mark it inactive instead.', 16, 1);
      RETURN;
    END

    DELETE FROM dbo.department
    OUTPUT DELETED.id, DELETED.name
    WHERE id = @id;
    RETURN;
  END

  RAISERROR('Invalid @qtype for sp_department. Use INSERT_UPDATE, SELECT, or DELETE.', 16, 1);
END
GO

-- ============================================
-- 3. Stored Procedure: dbo.sp_role
-- @qtype: 'INSERT_UPDATE' | 'SELECT' | 'DELETE'
-- ============================================
CREATE PROCEDURE dbo.sp_role
  @qtype NVARCHAR(50),
  @id INT = NULL,
  @name NVARCHAR(100) = NULL,
  @active BIT = 1
AS
BEGIN
  SET NOCOUNT ON;

  IF @qtype = 'INSERT_UPDATE'
  BEGIN
    IF @id IS NULL OR @id = 0
    BEGIN
      INSERT INTO dbo.role (name, active, createdat)
      VALUES (@name, ISNULL(@active, 1), GETDATE());

      SELECT id, name, active, createdat, updatedat
      FROM dbo.role
      WHERE id = SCOPE_IDENTITY();
    END
    ELSE
    BEGIN
      UPDATE dbo.role
      SET name = ISNULL(@name, name),
          active = ISNULL(@active, active),
          updatedat = GETDATE()
      WHERE id = @id;

      SELECT id, name, active, createdat, updatedat
      FROM dbo.role
      WHERE id = @id;
    END
    RETURN;
  END

  IF @qtype = 'SELECT'
  BEGIN
    SELECT id, name, active, createdat, updatedat
    FROM dbo.role
    WHERE (@id IS NULL OR @id = 0 OR id = @id)
    ORDER BY id ASC;
    RETURN;
  END

  IF @qtype = 'DELETE'
  BEGIN
    DELETE FROM dbo.role
    OUTPUT DELETED.id, DELETED.name
    WHERE id = @id;
    RETURN;
  END

  RAISERROR('Invalid @qtype for sp_role. Use INSERT_UPDATE, SELECT, or DELETE.', 16, 1);
END
GO

-- ============================================
-- 4. Stored Procedure: dbo.sp_user
-- @qtype: 'SELECT' | 'SIGNUP' | 'HR_CREATE' | 'LOGIN' | 'UPDATE' | 'TOGGLE_STATUS'
--       | 'UPDATE_PROFILE' | 'SAVE_REFRESH_TOKEN' | 'GET_REFRESH_TOKEN'
--       | 'LOGOUT' | 'BIRTHDAYS' | 'ROLES'
-- ============================================
CREATE PROCEDURE dbo.sp_user
  @qtype NVARCHAR(50),
  @id INT = NULL,
  @name NVARCHAR(100) = NULL,
  @email NVARCHAR(150) = NULL,
  @password NVARCHAR(255) = NULL,
  @roleid INT = NULL,
  @departmentid INT = NULL,
  @joiningdate DATE = NULL,
  @dob DATE = NULL,
  @isactive BIT = NULL,
  @refreshtoken NVARCHAR(500) = NULL,
  @updatedepartment BIT = 0,
  @updateextras BIT = 0,
  @filteractive BIT = NULL,
  @search NVARCHAR(100) = NULL
AS
BEGIN
  SET NOCOUNT ON;

  IF @qtype = 'ROLES'
  BEGIN
    SELECT id, name, active, createdat, updatedat
    FROM dbo.role
    WHERE active = 1
    ORDER BY id ASC;
    RETURN;
  END

  IF @qtype = 'SELECT'
  BEGIN
    SELECT
      u.id,
      u.name,
      u.email,
      u.roleid,
      r.name AS rolename,
      u.departmentid,
      d.name AS departmentname,
      u.joiningdate,
      u.dob,
      u.isactive,
      u.createdat,
      u.updatedat
    FROM dbo.[user] u
    LEFT JOIN dbo.role r ON r.id = u.roleid
    LEFT JOIN dbo.department d ON d.id = u.departmentid
    WHERE (@id IS NULL OR @id = 0 OR u.id = @id)
      AND (@roleid IS NULL OR @roleid = 0 OR u.roleid = @roleid)
      AND (
        @departmentid IS NULL OR @departmentid = 0
        OR (@departmentid = -1 AND u.departmentid IS NULL)
        OR (@departmentid > 0 AND u.departmentid = @departmentid)
      )
      AND (@filteractive IS NULL OR u.isactive = @filteractive)
      AND (
        @search IS NULL OR LTRIM(RTRIM(@search)) = ''
        OR LOWER(u.name) LIKE '%' + LOWER(LTRIM(RTRIM(@search))) + '%'
        OR LOWER(u.email) LIKE '%' + LOWER(LTRIM(RTRIM(@search))) + '%'
        OR LOWER(ISNULL(d.name, '')) LIKE '%' + LOWER(LTRIM(RTRIM(@search))) + '%'
      )
    ORDER BY u.id DESC;
    RETURN;
  END

  IF @qtype = 'SIGNUP'
  BEGIN
    IF EXISTS (SELECT 1 FROM dbo.[user] WHERE LOWER(email) = LOWER(@email))
    BEGIN
      RAISERROR('Email already exists.', 16, 1);
      RETURN;
    END

    IF @roleid IS NULL OR @roleid = 0
    BEGIN
      SELECT TOP 1 @roleid = id
      FROM dbo.role
      WHERE LOWER(name) = 'employee';

      SET @roleid = ISNULL(@roleid, 1);
    END

    INSERT INTO dbo.[user] (name, email, password, roleid, departmentid, dob, isactive, createdat)
    VALUES (@name, LOWER(@email), @password, @roleid, NULL, @dob, ISNULL(@isactive, 1), GETDATE());

    DECLARE @newUserId INT = SCOPE_IDENTITY();

    SELECT
      u.id,
      u.name,
      u.email,
      u.roleid,
      r.name AS rolename,
      u.departmentid,
      d.name AS departmentname,
      u.joiningdate,
      u.dob,
      u.isactive,
      u.createdat,
      u.updatedat
    FROM dbo.[user] u
    LEFT JOIN dbo.role r ON r.id = u.roleid
    LEFT JOIN dbo.department d ON d.id = u.departmentid
    WHERE u.id = @newUserId;
    RETURN;
  END

  IF @qtype = 'HR_CREATE'
  BEGIN
    IF EXISTS (SELECT 1 FROM dbo.[user] WHERE LOWER(email) = LOWER(@email))
    BEGIN
      RAISERROR('Email already exists.', 16, 1);
      RETURN;
    END

    IF @roleid IS NULL OR @roleid = 0
    BEGIN
      SELECT TOP 1 @roleid = id
      FROM dbo.role
      WHERE LOWER(name) = 'employee';

      SET @roleid = ISNULL(@roleid, 1);
    END

    IF NOT EXISTS (SELECT 1 FROM dbo.role WHERE id = @roleid AND active = 1)
    BEGIN
      RAISERROR('Selected role is invalid or inactive.', 16, 1);
      RETURN;
    END

    IF @departmentid IS NOT NULL AND @departmentid > 0
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM dbo.department WHERE id = @departmentid AND isactive = 1)
      BEGIN
        RAISERROR('Selected department is invalid or inactive.', 16, 1);
        RETURN;
      END
    END
    ELSE
    BEGIN
      SET @departmentid = NULL;
    END

    INSERT INTO dbo.[user] (
      name, email, password, roleid, departmentid,
      joiningdate, dob, isactive, createdat
    )
    VALUES (
      LTRIM(RTRIM(@name)), LOWER(LTRIM(RTRIM(@email))), @password, @roleid, @departmentid,
      @joiningdate, @dob, ISNULL(@isactive, 1), GETDATE()
    );

    DECLARE @hrNewUserId INT = SCOPE_IDENTITY();

    SELECT
      u.id,
      u.name,
      u.email,
      u.roleid,
      r.name AS rolename,
      u.departmentid,
      d.name AS departmentname,
      u.joiningdate,
      u.dob,
      u.isactive,
      u.createdat,
      u.updatedat
    FROM dbo.[user] u
    LEFT JOIN dbo.role r ON r.id = u.roleid
    LEFT JOIN dbo.department d ON d.id = u.departmentid
    WHERE u.id = @hrNewUserId;
    RETURN;
  END

  IF @qtype = 'LOGIN'
  BEGIN
    SELECT
      u.id,
      u.name,
      u.email,
      u.password,
      u.roleid,
      r.name AS rolename,
      u.departmentid,
      d.name AS departmentname,
      u.joiningdate,
      u.dob,
      u.isactive,
      u.createdat,
      u.updatedat
    FROM dbo.[user] u
    LEFT JOIN dbo.role r ON r.id = u.roleid
    LEFT JOIN dbo.department d ON d.id = u.departmentid
    WHERE LOWER(u.email) = LOWER(@email)
      AND u.isactive = 1;
    RETURN;
  END

  IF @qtype = 'UPDATE'
  BEGIN
    IF NOT EXISTS (SELECT 1 FROM dbo.[user] WHERE id = @id)
    BEGIN
      RAISERROR('User not found.', 16, 1);
      RETURN;
    END

    IF @email IS NOT NULL
      AND EXISTS (SELECT 1 FROM dbo.[user] WHERE LOWER(email) = LOWER(@email) AND id <> @id)
    BEGIN
      RAISERROR('Email already in use by another user.', 16, 1);
      RETURN;
    END

    IF @roleid IS NOT NULL AND @roleid > 0
      AND NOT EXISTS (SELECT 1 FROM dbo.role WHERE id = @roleid AND active = 1)
    BEGIN
      RAISERROR('Selected role is invalid or inactive.', 16, 1);
      RETURN;
    END

    IF @updatedepartment = 1
    BEGIN
      IF @departmentid IS NOT NULL AND @departmentid > 0
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM dbo.department WHERE id = @departmentid)
        BEGIN
          RAISERROR('Selected department not found.', 16, 1);
          RETURN;
        END
      END
      ELSE
      BEGIN
        SET @departmentid = NULL;
      END
    END

    UPDATE dbo.[user]
    SET name = ISNULL(NULLIF(LTRIM(RTRIM(@name)), ''), name),
        email = ISNULL(LOWER(NULLIF(LTRIM(RTRIM(@email)), '')), email),
        roleid = CASE WHEN @roleid IS NOT NULL AND @roleid > 0 THEN @roleid ELSE roleid END,
        departmentid = CASE WHEN @updatedepartment = 1 THEN @departmentid ELSE departmentid END,
        joiningdate = CASE WHEN @updateextras = 1 THEN @joiningdate ELSE joiningdate END,
        dob = CASE WHEN @updateextras = 1 THEN @dob ELSE ISNULL(@dob, dob) END,
        isactive = ISNULL(@isactive, isactive),
        refreshtoken = CASE WHEN @isactive = 0 THEN NULL ELSE refreshtoken END,
        updatedat = GETDATE()
    WHERE id = @id;

    SELECT
      u.id,
      u.name,
      u.email,
      u.roleid,
      r.name AS rolename,
      u.departmentid,
      d.name AS departmentname,
      u.joiningdate,
      u.dob,
      u.isactive,
      u.createdat,
      u.updatedat
    FROM dbo.[user] u
    LEFT JOIN dbo.role r ON r.id = u.roleid
    LEFT JOIN dbo.department d ON d.id = u.departmentid
    WHERE u.id = @id;
    RETURN;
  END

  IF @qtype = 'TOGGLE_STATUS'
  BEGIN
    IF NOT EXISTS (SELECT 1 FROM dbo.[user] WHERE id = @id)
    BEGIN
      RAISERROR('User not found.', 16, 1);
      RETURN;
    END

    UPDATE dbo.[user]
    SET isactive = @isactive,
        refreshtoken = CASE WHEN @isactive = 0 THEN NULL ELSE refreshtoken END,
        updatedat = GETDATE()
    WHERE id = @id;

    SELECT
      u.id,
      u.name,
      u.email,
      u.roleid,
      r.name AS rolename,
      u.departmentid,
      d.name AS departmentname,
      u.joiningdate,
      u.dob,
      u.isactive,
      u.createdat,
      u.updatedat
    FROM dbo.[user] u
    LEFT JOIN dbo.role r ON r.id = u.roleid
    LEFT JOIN dbo.department d ON d.id = u.departmentid
    WHERE u.id = @id;
    RETURN;
  END

  IF @qtype = 'SAVE_REFRESH_TOKEN'
  BEGIN
    UPDATE dbo.[user]
    SET refreshtoken = @refreshtoken,
        updatedat = GETDATE()
    WHERE id = @id;

    SELECT id, updatedat
    FROM dbo.[user]
    WHERE id = @id;
    RETURN;
  END

  IF @qtype = 'GET_REFRESH_TOKEN'
  BEGIN
    SELECT
      u.id,
      u.name,
      u.email,
      u.roleid,
      r.name AS rolename,
      u.departmentid,
      d.name AS departmentname,
      u.refreshtoken,
      u.isactive
    FROM dbo.[user] u
    LEFT JOIN dbo.role r ON r.id = u.roleid
    LEFT JOIN dbo.department d ON d.id = u.departmentid
    WHERE u.id = @id
      AND u.isactive = 1;
    RETURN;
  END

  IF @qtype = 'LOGOUT'
  BEGIN
    UPDATE dbo.[user]
    SET refreshtoken = NULL,
        updatedat = GETDATE()
    WHERE id = @id;

    SELECT id
    FROM dbo.[user]
    WHERE id = @id;
    RETURN;
  END

  IF @qtype = 'BIRTHDAYS'
  BEGIN
    DECLARE @today DATE = CAST(GETDATE() AS DATE);

    WITH BirthdayBase AS (
      SELECT
        u.id,
        u.name,
        u.email,
        u.roleid,
        r.name AS rolename,
        u.departmentid,
        d.name AS departmentname,
        u.dob,
        CASE
          WHEN u.dob IS NULL THEN NULL
          WHEN MONTH(u.dob) = 2 AND DAY(u.dob) = 29
            AND NOT ((YEAR(@today) % 4 = 0 AND YEAR(@today) % 100 <> 0) OR (YEAR(@today) % 400 = 0))
          THEN DATEFROMPARTS(YEAR(@today), 2, 28)
          ELSE DATEFROMPARTS(YEAR(@today), MONTH(u.dob), DAY(u.dob))
        END AS thisyearbirthday
      FROM dbo.[user] u
      LEFT JOIN dbo.role r ON r.id = u.roleid
      LEFT JOIN dbo.department d ON d.id = u.departmentid
      WHERE u.isactive = 1
    ),
    BirthdayCalc AS (
      SELECT
        id,
        name,
        email,
        roleid,
        rolename,
        departmentid,
        departmentname,
        dob,
        CASE
          WHEN dob IS NULL THEN NULL
          WHEN thisyearbirthday < @today THEN
            CASE
              WHEN MONTH(dob) = 2 AND DAY(dob) = 29
                AND NOT (((YEAR(@today) + 1) % 4 = 0 AND (YEAR(@today) + 1) % 100 <> 0) OR ((YEAR(@today) + 1) % 400 = 0))
              THEN DATEFROMPARTS(YEAR(@today) + 1, 2, 28)
              ELSE DATEFROMPARTS(YEAR(@today) + 1, MONTH(dob), DAY(dob))
            END
          ELSE thisyearbirthday
        END AS nextbirthday
      FROM BirthdayBase
    )
    SELECT
      id,
      name,
      email,
      roleid,
      rolename,
      departmentid,
      departmentname,
      dob,
      nextbirthday,
      CASE
        WHEN nextbirthday IS NULL THEN NULL
        ELSE DATEDIFF(DAY, @today, nextbirthday)
      END AS daysleft,
      CAST(CASE WHEN nextbirthday = @today THEN 1 ELSE 0 END AS BIT) AS istoday
    FROM BirthdayCalc
    ORDER BY
      CASE WHEN dob IS NULL THEN 1 ELSE 0 END ASC,
      DATEDIFF(DAY, @today, nextbirthday) ASC,
      name ASC;
    RETURN;
  END

  IF @qtype = 'UPDATE_PROFILE'
  BEGIN
    IF NOT EXISTS (SELECT 1 FROM dbo.[user] WHERE id = @id AND isactive = 1)
    BEGIN
      RAISERROR('User not found.', 16, 1);
      RETURN;
    END

    IF @name IS NULL OR LTRIM(RTRIM(@name)) = ''
    BEGIN
      RAISERROR('Name is required.', 16, 1);
      RETURN;
    END

    UPDATE dbo.[user]
    SET name = LTRIM(RTRIM(@name)),
        dob = @dob,
        updatedat = GETDATE()
    WHERE id = @id;

    SELECT
      u.id,
      u.name,
      u.email,
      u.roleid,
      r.name AS rolename,
      u.departmentid,
      d.name AS departmentname,
      u.joiningdate,
      u.dob,
      u.isactive,
      u.createdat,
      u.updatedat
    FROM dbo.[user] u
    LEFT JOIN dbo.role r ON r.id = u.roleid
    LEFT JOIN dbo.department d ON d.id = u.departmentid
    WHERE u.id = @id;
    RETURN;
  END

  RAISERROR('Invalid @qtype for sp_user.', 16, 1);
END
GO

-- ============================================
-- 5. Holiday Table & Stored Procedure (No Foreign Key)
-- ============================================

IF OBJECT_ID('dbo.sp_holiday', 'P') IS NOT NULL
  DROP PROCEDURE dbo.sp_holiday;
GO

IF OBJECT_ID('dbo.holiday', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.holiday (
    id INT IDENTITY(1,1) PRIMARY KEY,
    title NVARCHAR(150) NOT NULL,
    fromdate DATE NOT NULL,
    todate DATE NOT NULL,
    type NVARCHAR(50) NOT NULL DEFAULT 'Public',
    description NVARCHAR(300) NULL,
    isactive BIT NOT NULL DEFAULT 1,
    createdby INT NULL,
    createdat DATETIME2 NOT NULL DEFAULT GETDATE(),
    updatedat DATETIME2 NULL
  );
END
GO

-- @qtype: 'INSERT_UPDATE' | 'SELECT' | 'DELETE'
CREATE PROCEDURE dbo.sp_holiday
  @qtype NVARCHAR(50),
  @id INT = NULL,
  @title NVARCHAR(150) = NULL,
  @fromdate DATE = NULL,
  @todate DATE = NULL,
  @type NVARCHAR(50) = 'Public',
  @description NVARCHAR(300) = NULL,
  @isactive BIT = 1,
  @createdby INT = NULL,
  @year INT = NULL
AS
BEGIN
  SET NOCOUNT ON;

  IF @qtype = 'INSERT_UPDATE'
  BEGIN
    IF @todate IS NULL
      SET @todate = @fromdate;

    IF @todate < @fromdate
    BEGIN
      RAISERROR('To date cannot be earlier than from date.', 16, 1);
      RETURN;
    END

    IF @id IS NULL OR @id = 0
    BEGIN
      INSERT INTO dbo.holiday (title, fromdate, todate, type, description, isactive, createdby, createdat)
      VALUES (@title, @fromdate, @todate, ISNULL(@type, 'Public'), @description, ISNULL(@isactive, 1), @createdby, GETDATE());

      SELECT id, title, fromdate, todate, type, description, isactive, createdby, createdat, updatedat
      FROM dbo.holiday
      WHERE id = SCOPE_IDENTITY();
    END
    ELSE
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM dbo.holiday WHERE id = @id)
      BEGIN
        RAISERROR('Holiday not found.', 16, 1);
        RETURN;
      END

      UPDATE dbo.holiday
      SET title = ISNULL(@title, title),
          fromdate = ISNULL(@fromdate, fromdate),
          todate = ISNULL(@todate, todate),
          type = ISNULL(@type, type),
          description = @description,
          isactive = ISNULL(@isactive, isactive),
          updatedat = GETDATE()
      WHERE id = @id;

      SELECT id, title, fromdate, todate, type, description, isactive, createdby, createdat, updatedat
      FROM dbo.holiday
      WHERE id = @id;
    END
    RETURN;
  END

  IF @qtype = 'SELECT'
  BEGIN
    SELECT id, title, fromdate, todate, type, description, isactive, createdby, createdat, updatedat
    FROM dbo.holiday
    WHERE isactive = 1
      AND (@id IS NULL OR @id = 0 OR id = @id)
      AND (
        @year IS NULL OR @year = 0
        OR YEAR(fromdate) = @year
        OR YEAR(todate) = @year
      )
    ORDER BY fromdate ASC;
    RETURN;
  END

  IF @qtype = 'DELETE'
  BEGIN
    DELETE FROM dbo.holiday
    OUTPUT DELETED.id, DELETED.title
    WHERE id = @id;
    RETURN;
  END

  RAISERROR('Invalid @qtype for sp_holiday. Use INSERT_UPDATE, SELECT, or DELETE.', 16, 1);
END
GO

-- ============================================
-- 6. Leave Management Tables & Stored Procedures (No Foreign Key)
-- ============================================

IF OBJECT_ID('dbo.sp_leave_type', 'P') IS NOT NULL
  DROP PROCEDURE dbo.sp_leave_type;
GO

IF OBJECT_ID('dbo.sp_leave', 'P') IS NOT NULL
  DROP PROCEDURE dbo.sp_leave;
GO

IF OBJECT_ID('dbo.leave_types', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.leave_types (
    id INT IDENTITY(1,1) PRIMARY KEY,
    name NVARCHAR(100) NOT NULL UNIQUE,
    description NVARCHAR(300) NULL,
    isactive BIT NOT NULL DEFAULT 1,
    createdat DATETIME2 NOT NULL DEFAULT GETDATE(),
    updatedat DATETIME2 NULL
  );

  INSERT INTO dbo.leave_types (name, description, isactive)
  VALUES
    ('Casual Leave', 'Short planned or personal time off.', 1),
    ('Sick Leave', 'Medical or health-related leave.', 1),
    ('Emergency Leave', 'Urgent unforeseen personal or family situations.', 1);
END
GO

IF OBJECT_ID('dbo.leaves', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.leaves (
    id INT IDENTITY(1,1) PRIMARY KEY,
    userid INT NOT NULL,
    leavetypeid INT NOT NULL,
    fromdate DATE NOT NULL,
    todate DATE NOT NULL,
    totaldays DECIMAL(5,1) NOT NULL,
    reason NVARCHAR(500) NOT NULL,
    note NVARCHAR(500) NULL,
    status NVARCHAR(20) NOT NULL DEFAULT 'PENDING'
      CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED')),
    reviewedby INT NULL,
    reviewedat DATETIME2 NULL,
    hrreason NVARCHAR(500) NULL,
    createdby INT NOT NULL,
    createdat DATETIME2 NOT NULL DEFAULT GETDATE(),
    updatedat DATETIME2 NULL
  );
END
GO

-- @qtype: 'SELECT' | 'INSERT_UPDATE'
CREATE PROCEDURE dbo.sp_leave_type
  @qtype NVARCHAR(50),
  @id INT = NULL,
  @name NVARCHAR(100) = NULL,
  @description NVARCHAR(300) = NULL,
  @isactive BIT = 1,
  @includeinactive BIT = 0
AS
BEGIN
  SET NOCOUNT ON;

  IF @qtype = 'SELECT'
  BEGIN
    SELECT id, name, description, isactive, createdat, updatedat
    FROM dbo.leave_types
    WHERE (@includeinactive = 1 OR isactive = 1)
      AND (@id IS NULL OR @id = 0 OR id = @id)
    ORDER BY id ASC;
    RETURN;
  END

  IF @qtype = 'INSERT_UPDATE'
  BEGIN
    IF @id IS NULL OR @id = 0
    BEGIN
      INSERT INTO dbo.leave_types (name, description, isactive, createdat)
      VALUES (@name, @description, ISNULL(@isactive, 1), GETDATE());

      SELECT id, name, description, isactive, createdat, updatedat
      FROM dbo.leave_types
      WHERE id = SCOPE_IDENTITY();
    END
    ELSE
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM dbo.leave_types WHERE id = @id)
      BEGIN
        RAISERROR('Leave type not found.', 16, 1);
        RETURN;
      END

      UPDATE dbo.leave_types
      SET name = ISNULL(@name, name),
          description = @description,
          isactive = ISNULL(@isactive, isactive),
          updatedat = GETDATE()
      WHERE id = @id;

      SELECT id, name, description, isactive, createdat, updatedat
      FROM dbo.leave_types
      WHERE id = @id;
    END
    RETURN;
  END

  RAISERROR('Invalid @qtype for sp_leave_type. Use SELECT or INSERT_UPDATE.', 16, 1);
END
GO

-- @qtype: 'APPLY' | 'HR_CREATE' | 'MY_LEAVES' | 'SELECT_ALL'
--       | 'GET_BY_ID' | 'CANCEL' | 'APPROVE' | 'REJECT' | 'SUMMARY'
CREATE PROCEDURE dbo.sp_leave
  @qtype NVARCHAR(50),
  @id INT = NULL,
  @userid INT = NULL,
  @departmentid INT = NULL,
  @leavetypeid INT = NULL,
  @fromdate DATE = NULL,
  @todate DATE = NULL,
  @reason NVARCHAR(500) = NULL,
  @note NVARCHAR(500) = NULL,
  @status NVARCHAR(20) = NULL,
  @reviewedby INT = NULL,
  @hrreason NVARCHAR(500) = NULL,
  @createdby INT = NULL,
  @search NVARCHAR(100) = NULL
AS
BEGIN
  SET NOCOUNT ON;

  IF @qtype = 'APPLY'
  BEGIN
    BEGIN TRY
      BEGIN TRANSACTION;

      IF @userid IS NULL OR NOT EXISTS (SELECT 1 FROM dbo.[user] WHERE id = @userid AND isactive = 1)
      BEGIN
        RAISERROR('Employee not found or inactive.', 16, 1);
      END

      IF @leavetypeid IS NULL OR NOT EXISTS (SELECT 1 FROM dbo.leave_types WHERE id = @leavetypeid AND isactive = 1)
      BEGIN
        RAISERROR('Selected leave type is invalid or inactive.', 16, 1);
      END

      IF @fromdate IS NULL OR @todate IS NULL OR @todate < @fromdate
      BEGIN
        RAISERROR('To date cannot be earlier than from date.', 16, 1);
      END

      IF EXISTS (
        SELECT 1
        FROM dbo.leaves
        WHERE userid = @userid
          AND status IN ('PENDING', 'APPROVED')
          AND fromdate <= @todate
          AND todate >= @fromdate
      )
      BEGIN
        RAISERROR('You already have a pending or approved leave overlapping these dates.', 16, 1);
      END

      DECLARE @applyDays DECIMAL(5,1) = DATEDIFF(DAY, @fromdate, @todate) + 1;

      INSERT INTO dbo.leaves (
        userid, leavetypeid, fromdate, todate, totaldays,
        reason, note, status, createdby, createdat
      )
      VALUES (
        @userid, @leavetypeid, @fromdate, @todate, @applyDays,
        @reason, @note, 'PENDING', @userid, GETDATE()
      );

      DECLARE @newLeaveId INT = SCOPE_IDENTITY();

      COMMIT TRANSACTION;

      SELECT
        l.id, l.userid, u.name AS employeename, u.email AS employeeemail,
        r.name AS employeerole, u.departmentid, d.name AS departmentname,
        l.leavetypeid, lt.name AS leavetypename,
        l.fromdate, l.todate, l.totaldays, l.reason, l.note, l.status,
        l.reviewedby, rv.name AS reviewername, l.reviewedat, l.hrreason,
        l.createdby, cb.name AS creatorname, l.createdat, l.updatedat
      FROM dbo.leaves l
      LEFT JOIN dbo.[user] u ON u.id = l.userid
      LEFT JOIN dbo.role r ON r.id = u.roleid
      LEFT JOIN dbo.department d ON d.id = u.departmentid
      LEFT JOIN dbo.leave_types lt ON lt.id = l.leavetypeid
      LEFT JOIN dbo.[user] rv ON rv.id = l.reviewedby
      LEFT JOIN dbo.[user] cb ON cb.id = l.createdby
      WHERE l.id = @newLeaveId;
      RETURN;
    END TRY
    BEGIN CATCH
      IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
      DECLARE @applyErr NVARCHAR(4000) = ERROR_MESSAGE();
      RAISERROR(@applyErr, 16, 1);
      RETURN;
    END CATCH
  END

  IF @qtype = 'HR_CREATE'
  BEGIN
    BEGIN TRY
      BEGIN TRANSACTION;

      IF @userid IS NULL OR NOT EXISTS (SELECT 1 FROM dbo.[user] WHERE id = @userid AND isactive = 1)
      BEGIN
        RAISERROR('Employee not found or inactive.', 16, 1);
      END

      IF @leavetypeid IS NULL OR NOT EXISTS (SELECT 1 FROM dbo.leave_types WHERE id = @leavetypeid AND isactive = 1)
      BEGIN
        RAISERROR('Selected leave type is invalid or inactive.', 16, 1);
      END

      IF @fromdate IS NULL OR @todate IS NULL OR @todate < @fromdate
      BEGIN
        RAISERROR('To date cannot be earlier than from date.', 16, 1);
      END

      IF EXISTS (
        SELECT 1
        FROM dbo.leaves
        WHERE userid = @userid
          AND status IN ('PENDING', 'APPROVED')
          AND fromdate <= @todate
          AND todate >= @fromdate
      )
      BEGIN
        RAISERROR('Selected employee already has a pending or approved leave overlapping these dates.', 16, 1);
      END

      DECLARE @hrDays DECIMAL(5,1) = DATEDIFF(DAY, @fromdate, @todate) + 1;

      INSERT INTO dbo.leaves (
        userid, leavetypeid, fromdate, todate, totaldays,
        reason, note, status, reviewedby, reviewedat, hrreason,
        createdby, createdat
      )
      VALUES (
        @userid, @leavetypeid, @fromdate, @todate, @hrDays,
        @reason, @note, 'APPROVED', @createdby, GETDATE(), @hrreason,
        @createdby, GETDATE()
      );

      DECLARE @hrNewLeaveId INT = SCOPE_IDENTITY();

      COMMIT TRANSACTION;

      SELECT
        l.id, l.userid, u.name AS employeename, u.email AS employeeemail,
        r.name AS employeerole, u.departmentid, d.name AS departmentname,
        l.leavetypeid, lt.name AS leavetypename,
        l.fromdate, l.todate, l.totaldays, l.reason, l.note, l.status,
        l.reviewedby, rv.name AS reviewername, l.reviewedat, l.hrreason,
        l.createdby, cb.name AS creatorname, l.createdat, l.updatedat
      FROM dbo.leaves l
      LEFT JOIN dbo.[user] u ON u.id = l.userid
      LEFT JOIN dbo.role r ON r.id = u.roleid
      LEFT JOIN dbo.department d ON d.id = u.departmentid
      LEFT JOIN dbo.leave_types lt ON lt.id = l.leavetypeid
      LEFT JOIN dbo.[user] rv ON rv.id = l.reviewedby
      LEFT JOIN dbo.[user] cb ON cb.id = l.createdby
      WHERE l.id = @hrNewLeaveId;
      RETURN;
    END TRY
    BEGIN CATCH
      IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
      DECLARE @hrCreateErr NVARCHAR(4000) = ERROR_MESSAGE();
      RAISERROR(@hrCreateErr, 16, 1);
      RETURN;
    END CATCH
  END

  IF @qtype = 'MY_LEAVES'
  BEGIN
    SELECT
      l.id, l.userid, u.name AS employeename, u.email AS employeeemail,
      r.name AS employeerole, u.departmentid, d.name AS departmentname,
      l.leavetypeid, lt.name AS leavetypename,
      l.fromdate, l.todate, l.totaldays, l.reason, l.note, l.status,
      l.reviewedby, rv.name AS reviewername, l.reviewedat, l.hrreason,
      l.createdby, cb.name AS creatorname, l.createdat, l.updatedat
    FROM dbo.leaves l
    LEFT JOIN dbo.[user] u ON u.id = l.userid
    LEFT JOIN dbo.role r ON r.id = u.roleid
    LEFT JOIN dbo.department d ON d.id = u.departmentid
    LEFT JOIN dbo.leave_types lt ON lt.id = l.leavetypeid
    LEFT JOIN dbo.[user] rv ON rv.id = l.reviewedby
    LEFT JOIN dbo.[user] cb ON cb.id = l.createdby
    WHERE l.userid = @userid
      AND (@status IS NULL OR @status = '' OR UPPER(l.status) = UPPER(@status))
      AND (@leavetypeid IS NULL OR @leavetypeid = 0 OR l.leavetypeid = @leavetypeid)
    ORDER BY l.createdat DESC, l.id DESC;
    RETURN;
  END

  IF @qtype = 'SELECT_ALL'
  BEGIN
    SELECT
      l.id, l.userid, u.name AS employeename, u.email AS employeeemail,
      r.name AS employeerole, u.departmentid, d.name AS departmentname,
      l.leavetypeid, lt.name AS leavetypename,
      l.fromdate, l.todate, l.totaldays, l.reason, l.note, l.status,
      l.reviewedby, rv.name AS reviewername, l.reviewedat, l.hrreason,
      l.createdby, cb.name AS creatorname, l.createdat, l.updatedat
    FROM dbo.leaves l
    LEFT JOIN dbo.[user] u ON u.id = l.userid
    LEFT JOIN dbo.role r ON r.id = u.roleid
    LEFT JOIN dbo.department d ON d.id = u.departmentid
    LEFT JOIN dbo.leave_types lt ON lt.id = l.leavetypeid
    LEFT JOIN dbo.[user] rv ON rv.id = l.reviewedby
    LEFT JOIN dbo.[user] cb ON cb.id = l.createdby
    WHERE LOWER(ISNULL(r.name, '')) <> 'hr'
      AND (@userid IS NULL OR @userid = 0 OR l.userid = @userid)
      AND (
        @departmentid IS NULL OR @departmentid = 0
        OR (@departmentid = -1 AND u.departmentid IS NULL)
        OR (@departmentid > 0 AND u.departmentid = @departmentid)
      )
      AND (@leavetypeid IS NULL OR @leavetypeid = 0 OR l.leavetypeid = @leavetypeid)
      AND (@status IS NULL OR @status = '' OR UPPER(l.status) = UPPER(@status))
      AND (@fromdate IS NULL OR l.todate >= @fromdate)
      AND (@todate IS NULL OR l.fromdate <= @todate)
      AND (
        @search IS NULL OR @search = ''
        OR LOWER(u.name) LIKE '%' + LOWER(@search) + '%'
        OR LOWER(u.email) LIKE '%' + LOWER(@search) + '%'
        OR LOWER(lt.name) LIKE '%' + LOWER(@search) + '%'
        OR LOWER(ISNULL(d.name, '')) LIKE '%' + LOWER(@search) + '%'
      )
    ORDER BY
      CASE WHEN l.status = 'PENDING' THEN 0 ELSE 1 END ASC,
      l.createdat DESC,
      l.id DESC;
    RETURN;
  END

  IF @qtype = 'GET_BY_ID'
  BEGIN
    SELECT
      l.id, l.userid, u.name AS employeename, u.email AS employeeemail,
      r.name AS employeerole, u.departmentid, d.name AS departmentname,
      l.leavetypeid, lt.name AS leavetypename,
      l.fromdate, l.todate, l.totaldays, l.reason, l.note, l.status,
      l.reviewedby, rv.name AS reviewername, l.reviewedat, l.hrreason,
      l.createdby, cb.name AS creatorname, l.createdat, l.updatedat
    FROM dbo.leaves l
    LEFT JOIN dbo.[user] u ON u.id = l.userid
    LEFT JOIN dbo.role r ON r.id = u.roleid
    LEFT JOIN dbo.department d ON d.id = u.departmentid
    LEFT JOIN dbo.leave_types lt ON lt.id = l.leavetypeid
    LEFT JOIN dbo.[user] rv ON rv.id = l.reviewedby
    LEFT JOIN dbo.[user] cb ON cb.id = l.createdby
    WHERE l.id = @id;
    RETURN;
  END

  IF @qtype = 'CANCEL'
  BEGIN
    BEGIN TRY
      BEGIN TRANSACTION;

      DECLARE @cancelOwner INT;
      DECLARE @cancelStatus NVARCHAR(20);

      SELECT @cancelOwner = userid, @cancelStatus = status
      FROM dbo.leaves WITH (UPDLOCK, HOLDLOCK)
      WHERE id = @id;

      IF @cancelOwner IS NULL
      BEGIN
        RAISERROR('Leave request not found.', 16, 1);
      END

      IF @cancelOwner <> @userid
      BEGIN
        RAISERROR('You can only cancel your own leave requests.', 16, 1);
      END

      IF @cancelStatus <> 'PENDING'
      BEGIN
        RAISERROR('Only pending leave requests can be cancelled.', 16, 1);
      END

      UPDATE dbo.leaves
      SET status = 'CANCELLED',
          updatedat = GETDATE()
      WHERE id = @id;

      COMMIT TRANSACTION;

      SELECT
        l.id, l.userid, u.name AS employeename, u.email AS employeeemail,
        r.name AS employeerole, u.departmentid, d.name AS departmentname,
        l.leavetypeid, lt.name AS leavetypename,
        l.fromdate, l.todate, l.totaldays, l.reason, l.note, l.status,
        l.reviewedby, rv.name AS reviewername, l.reviewedat, l.hrreason,
        l.createdby, cb.name AS creatorname, l.createdat, l.updatedat
      FROM dbo.leaves l
      LEFT JOIN dbo.[user] u ON u.id = l.userid
      LEFT JOIN dbo.role r ON r.id = u.roleid
      LEFT JOIN dbo.department d ON d.id = u.departmentid
      LEFT JOIN dbo.leave_types lt ON lt.id = l.leavetypeid
      LEFT JOIN dbo.[user] rv ON rv.id = l.reviewedby
      LEFT JOIN dbo.[user] cb ON cb.id = l.createdby
      WHERE l.id = @id;
      RETURN;
    END TRY
    BEGIN CATCH
      IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
      DECLARE @cancelErr NVARCHAR(4000) = ERROR_MESSAGE();
      RAISERROR(@cancelErr, 16, 1);
      RETURN;
    END CATCH
  END

  IF @qtype = 'APPROVE'
  BEGIN
    BEGIN TRY
      BEGIN TRANSACTION;

      DECLARE @appUserId INT;
      DECLARE @appStatus NVARCHAR(20);
      DECLARE @appFrom DATE;
      DECLARE @appTo DATE;

      SELECT
        @appUserId = userid,
        @appStatus = status,
        @appFrom = fromdate,
        @appTo = todate
      FROM dbo.leaves WITH (UPDLOCK, HOLDLOCK)
      WHERE id = @id;

      IF @appUserId IS NULL
      BEGIN
        RAISERROR('Leave request not found.', 16, 1);
      END

      IF @appStatus <> 'PENDING'
      BEGIN
        RAISERROR('Only pending leave requests can be approved.', 16, 1);
      END

      IF EXISTS (
        SELECT 1
        FROM dbo.leaves
        WHERE userid = @appUserId
          AND id <> @id
          AND status = 'APPROVED'
          AND fromdate <= @appTo
          AND todate >= @appFrom
      )
      BEGIN
        RAISERROR('Cannot approve because employee already has an approved leave overlapping these dates.', 16, 1);
      END

      UPDATE dbo.leaves
      SET status = 'APPROVED',
          hrreason = @hrreason,
          reviewedby = @reviewedby,
          reviewedat = GETDATE(),
          updatedat = GETDATE()
      WHERE id = @id;

      COMMIT TRANSACTION;

      SELECT
        l.id, l.userid, u.name AS employeename, u.email AS employeeemail,
        r.name AS employeerole, u.departmentid, d.name AS departmentname,
        l.leavetypeid, lt.name AS leavetypename,
        l.fromdate, l.todate, l.totaldays, l.reason, l.note, l.status,
        l.reviewedby, rv.name AS reviewername, l.reviewedat, l.hrreason,
        l.createdby, cb.name AS creatorname, l.createdat, l.updatedat
      FROM dbo.leaves l
      LEFT JOIN dbo.[user] u ON u.id = l.userid
      LEFT JOIN dbo.role r ON r.id = u.roleid
      LEFT JOIN dbo.department d ON d.id = u.departmentid
      LEFT JOIN dbo.leave_types lt ON lt.id = l.leavetypeid
      LEFT JOIN dbo.[user] rv ON rv.id = l.reviewedby
      LEFT JOIN dbo.[user] cb ON cb.id = l.createdby
      WHERE l.id = @id;
      RETURN;
    END TRY
    BEGIN CATCH
      IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
      DECLARE @approveErr NVARCHAR(4000) = ERROR_MESSAGE();
      RAISERROR(@approveErr, 16, 1);
      RETURN;
    END CATCH
  END

  IF @qtype = 'REJECT'
  BEGIN
    BEGIN TRY
      BEGIN TRANSACTION;

      DECLARE @rejStatus NVARCHAR(20);

      SELECT @rejStatus = status
      FROM dbo.leaves WITH (UPDLOCK, HOLDLOCK)
      WHERE id = @id;

      IF @rejStatus IS NULL
      BEGIN
        RAISERROR('Leave request not found.', 16, 1);
      END

      IF @rejStatus <> 'PENDING'
      BEGIN
        RAISERROR('Only pending leave requests can be rejected.', 16, 1);
      END

      IF @hrreason IS NULL OR LTRIM(RTRIM(@hrreason)) = ''
      BEGIN
        RAISERROR('Rejection reason is required.', 16, 1);
      END

      UPDATE dbo.leaves
      SET status = 'REJECTED',
          hrreason = @hrreason,
          reviewedby = @reviewedby,
          reviewedat = GETDATE(),
          updatedat = GETDATE()
      WHERE id = @id;

      COMMIT TRANSACTION;

      SELECT
        l.id, l.userid, u.name AS employeename, u.email AS employeeemail,
        r.name AS employeerole, u.departmentid, d.name AS departmentname,
        l.leavetypeid, lt.name AS leavetypename,
        l.fromdate, l.todate, l.totaldays, l.reason, l.note, l.status,
        l.reviewedby, rv.name AS reviewername, l.reviewedat, l.hrreason,
        l.createdby, cb.name AS creatorname, l.createdat, l.updatedat
      FROM dbo.leaves l
      LEFT JOIN dbo.[user] u ON u.id = l.userid
      LEFT JOIN dbo.role r ON r.id = u.roleid
      LEFT JOIN dbo.department d ON d.id = u.departmentid
      LEFT JOIN dbo.leave_types lt ON lt.id = l.leavetypeid
      LEFT JOIN dbo.[user] rv ON rv.id = l.reviewedby
      LEFT JOIN dbo.[user] cb ON cb.id = l.createdby
      WHERE l.id = @id;
      RETURN;
    END TRY
    BEGIN CATCH
      IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
      DECLARE @rejectErr NVARCHAR(4000) = ERROR_MESSAGE();
      RAISERROR(@rejectErr, 16, 1);
      RETURN;
    END CATCH
  END

  IF @qtype = 'SUMMARY'
  BEGIN
    SELECT
      COUNT(*) AS totalrequests,
      ISNULL(SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END), 0) AS pendingrequests,
      ISNULL(SUM(CASE WHEN status = 'APPROVED' THEN 1 ELSE 0 END), 0) AS approvedrequests,
      ISNULL(SUM(CASE WHEN status = 'REJECTED' THEN 1 ELSE 0 END), 0) AS rejectedrequests,
      ISNULL(SUM(CASE WHEN status = 'CANCELLED' THEN 1 ELSE 0 END), 0) AS cancelledrequests,
      ISNULL(SUM(CASE WHEN status = 'APPROVED' THEN totaldays ELSE 0 END), 0) AS approveddays
    FROM dbo.leaves l
    LEFT JOIN dbo.[user] u ON u.id = l.userid
    LEFT JOIN dbo.role r ON r.id = u.roleid
    WHERE (
      (@userid IS NOT NULL AND @userid > 0 AND l.userid = @userid)
      OR ((@userid IS NULL OR @userid = 0) AND LOWER(ISNULL(r.name, '')) <> 'hr')
    );
    RETURN;
  END

  RAISERROR('Invalid @qtype for sp_leave.', 16, 1);
END
GO

-- ============================================
-- 7. Attendance Tables & Stored Procedure (No Foreign Key)
-- Multi-session Work / Lunch / Break tracking using SQL Server GETDATE()
-- ============================================

IF OBJECT_ID('dbo.sp_attendance', 'P') IS NOT NULL
  DROP PROCEDURE dbo.sp_attendance;
GO

IF OBJECT_ID('dbo.attendance', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.attendance (
    id INT IDENTITY(1,1) PRIMARY KEY,
    userid INT NOT NULL,
    attendancedate DATE NOT NULL,
    firstpunchin DATETIME2 NULL,
    lastpunchout DATETIME2 NULL,
    totalminutes INT NOT NULL DEFAULT 0,
    status NVARCHAR(20) NOT NULL DEFAULT 'IN_PROGRESS'
      CHECK (status IN ('IN_PROGRESS', 'PRESENT', 'HALF_DAY', 'MISSED_OUT')),
    createdat DATETIME2 NOT NULL DEFAULT GETDATE(),
    updatedat DATETIME2 NULL,
    CONSTRAINT UQ_attendance_user_date UNIQUE (userid, attendancedate)
  );
END
ELSE
BEGIN
  -- Drop redundant breakminutes column (+ its default constraint) if present
  IF COL_LENGTH('dbo.attendance', 'breakminutes') IS NOT NULL
  BEGIN
    DECLARE @dfBreak NVARCHAR(200);
    SELECT @dfBreak = dc.name
    FROM sys.default_constraints dc
    INNER JOIN sys.columns c ON c.object_id = dc.parent_object_id AND c.column_id = dc.parent_column_id
    WHERE dc.parent_object_id = OBJECT_ID('dbo.attendance') AND c.name = 'breakminutes';

    IF @dfBreak IS NOT NULL
      EXEC('ALTER TABLE dbo.attendance DROP CONSTRAINT [' + @dfBreak + ']');

    ALTER TABLE dbo.attendance DROP COLUMN breakminutes;
  END

  -- Drop redundant sessioncount column (+ its default constraint) if present
  IF COL_LENGTH('dbo.attendance', 'sessioncount') IS NOT NULL
  BEGIN
    DECLARE @dfSession NVARCHAR(200);
    SELECT @dfSession = dc.name
    FROM sys.default_constraints dc
    INNER JOIN sys.columns c ON c.object_id = dc.parent_object_id AND c.column_id = dc.parent_column_id
    WHERE dc.parent_object_id = OBJECT_ID('dbo.attendance') AND c.name = 'sessioncount';

    IF @dfSession IS NOT NULL
      EXEC('ALTER TABLE dbo.attendance DROP CONSTRAINT [' + @dfSession + ']');

    ALTER TABLE dbo.attendance DROP COLUMN sessioncount;
  END
END
GO

IF OBJECT_ID('dbo.attendance_logs', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.attendance_logs (
    id INT IDENTITY(1,1) PRIMARY KEY,
    attendanceid INT NOT NULL,
    userid INT NOT NULL,
    attendancedate DATE NOT NULL,
    logtype NVARCHAR(20) NOT NULL DEFAULT 'WORK'
      CHECK (logtype IN ('WORK', 'LUNCH', 'BREAK')),
    punchin DATETIME2 NOT NULL,
    punchout DATETIME2 NULL,
    durationminutes INT NULL,
    createdat DATETIME2 NOT NULL DEFAULT GETDATE(),
    updatedat DATETIME2 NULL
  );

  CREATE INDEX IX_attendance_logs_user_date
    ON dbo.attendance_logs (userid, attendancedate, punchin);
END
ELSE IF COL_LENGTH('dbo.attendance_logs', 'logtype') IS NULL
BEGIN
  ALTER TABLE dbo.attendance_logs
  ADD logtype NVARCHAR(20) NOT NULL
    CONSTRAINT DF_attendance_logs_logtype DEFAULT 'WORK'
    CONSTRAINT CK_attendance_logs_logtype CHECK (logtype IN ('WORK', 'LUNCH', 'BREAK'));
END
GO

-- @qtype: 'TODAY' | 'PUNCH_IN' | 'START_BREAK' | 'PUNCH_OUT' | 'LAST_7_DAYS'
--       | 'MONTHLY_REPORT' | 'HR_DAILY_REPORT' | 'HR_MONTHLY_REPORT'
-- All timestamps come strictly from SQL Server GETDATE() (no client time inputs)
CREATE PROCEDURE dbo.sp_attendance
  @qtype NVARCHAR(50),
  @userid INT = NULL,
  @logtype NVARCHAR(20) = NULL,
  @year INT = NULL,
  @month INT = NULL,
  @date DATE = NULL,
  @departmentid INT = NULL,
  @search NVARCHAR(100) = NULL
AS
BEGIN
  SET NOCOUNT ON;

  DECLARE @now DATETIME2 = GETDATE();
  DECLARE @today DATE = CAST(@now AS DATE);

  IF @qtype NOT IN ('HR_DAILY_REPORT', 'HR_MONTHLY_REPORT')
  BEGIN
    IF @userid IS NULL OR NOT EXISTS (SELECT 1 FROM dbo.[user] WHERE id = @userid AND isactive = 1)
    BEGIN
      RAISERROR('Employee not found or inactive.', 16, 1);
      RETURN;
    END
  END

  -- PUNCH_IN: Starts a new WORK session (if currently on LUNCH/BREAK, closes it automatically and resumes WORK)
  IF @qtype = 'PUNCH_IN'
  BEGIN
    BEGIN TRY
      BEGIN TRANSACTION;

      DECLARE @inOpenId INT = NULL;
      DECLARE @inOpenType NVARCHAR(20) = NULL;
      DECLARE @inOpenStart DATETIME2 = NULL;

      SELECT TOP 1
        @inOpenId = id,
        @inOpenType = logtype,
        @inOpenStart = punchin
      FROM dbo.attendance_logs WITH (UPDLOCK, HOLDLOCK)
      WHERE userid = @userid
        AND attendancedate = @today
        AND punchout IS NULL
      ORDER BY punchin DESC, id DESC;

      IF @inOpenId IS NOT NULL AND @inOpenType = 'WORK'
      BEGIN
        RAISERROR('You are already working. Please start a break or punch out first.', 16, 1);
      END

      -- If resuming from LUNCH or BREAK, close the active break log
      IF @inOpenId IS NOT NULL
      BEGIN
        UPDATE dbo.attendance_logs
        SET punchout = @now,
            durationminutes = CASE WHEN @now > @inOpenStart THEN DATEDIFF(MINUTE, @inOpenStart, @now) ELSE 0 END,
            updatedat = @now
        WHERE id = @inOpenId;
      END

      DECLARE @attId INT;
      SELECT @attId = id
      FROM dbo.attendance WITH (UPDLOCK, HOLDLOCK)
      WHERE userid = @userid
        AND attendancedate = @today;

      IF @attId IS NULL
      BEGIN
        INSERT INTO dbo.attendance (
          userid, attendancedate, firstpunchin, lastpunchout,
          totalminutes, status, createdat
        )
        VALUES (
          @userid, @today, @now, NULL,
          0, 'IN_PROGRESS', @now
        );
        SET @attId = SCOPE_IDENTITY();
      END

      INSERT INTO dbo.attendance_logs (
        attendanceid, userid, attendancedate, logtype, punchin, punchout, durationminutes, createdat
      )
      VALUES (
        @attId, @userid, @today, 'WORK', @now, NULL, NULL, @now
      );

      UPDATE dbo.attendance
      SET firstpunchin = (SELECT MIN(punchin) FROM dbo.attendance_logs WHERE attendanceid = @attId AND logtype = 'WORK'),
          totalminutes = ISNULL((SELECT SUM(ISNULL(durationminutes, 0)) FROM dbo.attendance_logs WHERE attendanceid = @attId AND logtype = 'WORK'), 0),
          status = 'IN_PROGRESS',
          updatedat = @now
      WHERE id = @attId;

      COMMIT TRANSACTION;
      SET @qtype = 'TODAY';
    END TRY
    BEGIN CATCH
      IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
      DECLARE @inErr NVARCHAR(4000) = ERROR_MESSAGE();
      RAISERROR(@inErr, 16, 1);
      RETURN;
    END CATCH
  END

  -- START_BREAK: Closes active WORK session and opens a LUNCH or BREAK log
  IF @qtype = 'START_BREAK'
  BEGIN
    BEGIN TRY
      BEGIN TRANSACTION;

      DECLARE @cleanBreakType NVARCHAR(20) = UPPER(LTRIM(RTRIM(ISNULL(@logtype, 'BREAK'))));
      IF @cleanBreakType NOT IN ('LUNCH', 'BREAK')
      BEGIN
        RAISERROR('Invalid break type. Use LUNCH or BREAK.', 16, 1);
      END

      DECLARE @brkOpenId INT = NULL;
      DECLARE @brkAttId INT = NULL;
      DECLARE @brkOpenType NVARCHAR(20) = NULL;
      DECLARE @brkOpenStart DATETIME2 = NULL;

      SELECT TOP 1
        @brkOpenId = id,
        @brkAttId = attendanceid,
        @brkOpenType = logtype,
        @brkOpenStart = punchin
      FROM dbo.attendance_logs WITH (UPDLOCK, HOLDLOCK)
      WHERE userid = @userid
        AND attendancedate = @today
        AND punchout IS NULL
      ORDER BY punchin DESC, id DESC;

      IF @brkOpenId IS NULL
      BEGIN
        RAISERROR('Please punch in first before taking a break.', 16, 1);
      END

      IF @brkOpenType <> 'WORK'
      BEGIN
        RAISERROR('You are already on a break. Resume work first.', 16, 1);
      END

      UPDATE dbo.attendance_logs
      SET punchout = @now,
          durationminutes = CASE WHEN @now > @brkOpenStart THEN DATEDIFF(MINUTE, @brkOpenStart, @now) ELSE 0 END,
          updatedat = @now
      WHERE id = @brkOpenId;

      INSERT INTO dbo.attendance_logs (
        attendanceid, userid, attendancedate, logtype, punchin, punchout, durationminutes, createdat
      )
      VALUES (
        @brkAttId, @userid, @today, @cleanBreakType, @now, NULL, NULL, @now
      );

      UPDATE dbo.attendance
      SET totalminutes = ISNULL((SELECT SUM(ISNULL(durationminutes, 0)) FROM dbo.attendance_logs WHERE attendanceid = @brkAttId AND logtype = 'WORK'), 0),
          status = 'IN_PROGRESS',
          updatedat = @now
      WHERE id = @brkAttId;

      COMMIT TRANSACTION;
      SET @qtype = 'TODAY';
    END TRY
    BEGIN CATCH
      IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
      DECLARE @brkErr NVARCHAR(4000) = ERROR_MESSAGE();
      RAISERROR(@brkErr, 16, 1);
      RETURN;
    END CATCH
  END

  -- PUNCH_OUT: Closes active session (WORK, LUNCH, or BREAK) and updates daily WORK total
  IF @qtype = 'PUNCH_OUT'
  BEGIN
    BEGIN TRY
      BEGIN TRANSACTION;

      DECLARE @openLogId INT = NULL;
      DECLARE @openAttId INT = NULL;
      DECLARE @openPunchIn DATETIME2 = NULL;

      SELECT TOP 1
        @openLogId = id,
        @openAttId = attendanceid,
        @openPunchIn = punchin
      FROM dbo.attendance_logs WITH (UPDLOCK, HOLDLOCK)
      WHERE userid = @userid
        AND attendancedate = @today
        AND punchout IS NULL
      ORDER BY punchin DESC, id DESC;

      IF @openLogId IS NULL
      BEGIN
        RAISERROR('No active session found for today. Please punch in first.', 16, 1);
      END

      UPDATE dbo.attendance_logs
      SET punchout = @now,
          durationminutes = CASE WHEN @now > @openPunchIn THEN DATEDIFF(MINUTE, @openPunchIn, @now) ELSE 0 END,
          updatedat = @now
      WHERE id = @openLogId;

      DECLARE @outWorkMin INT = ISNULL((
        SELECT SUM(ISNULL(durationminutes, 0))
        FROM dbo.attendance_logs
        WHERE attendanceid = @openAttId
          AND logtype = 'WORK'
      ), 0);

      UPDATE dbo.attendance
      SET firstpunchin = (SELECT MIN(punchin) FROM dbo.attendance_logs WHERE attendanceid = @openAttId AND logtype = 'WORK'),
          lastpunchout = @now,
          totalminutes = @outWorkMin,
          status = CASE
            WHEN @outWorkMin >= 480 THEN 'PRESENT'
            ELSE 'HALF_DAY'
          END,
          updatedat = @now
      WHERE id = @openAttId;

      COMMIT TRANSACTION;
      SET @qtype = 'TODAY';
    END TRY
    BEGIN CATCH
      IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
      DECLARE @outErr NVARCHAR(4000) = ERROR_MESSAGE();
      RAISERROR(@outErr, 16, 1);
      RETURN;
    END CATCH
  END

  IF @qtype = 'TODAY'
  BEGIN
    DECLARE @todayWorkSec INT = 0;
    DECLARE @todayBreakSec INT = 0;
    DECLARE @todayLogCount INT = 0;
    DECLARE @activeLogId INT = NULL;
    DECLARE @activeLogType NVARCHAR(20) = NULL;
    DECLARE @activePunchIn DATETIME2 = NULL;

    SELECT TOP 1
      @activeLogId = id,
      @activeLogType = logtype,
      @activePunchIn = punchin
    FROM dbo.attendance_logs
    WHERE userid = @userid
      AND attendancedate = @today
      AND punchout IS NULL
    ORDER BY punchin DESC, id DESC;

    SELECT
      @todayLogCount = COUNT(*),
      @todayWorkSec = ISNULL(SUM(
        CASE WHEN logtype = 'WORK' AND punchout IS NOT NULL AND punchout >= punchin
        THEN DATEDIFF(SECOND, punchin, punchout) ELSE 0 END
      ), 0),
      @todayBreakSec = ISNULL(SUM(
        CASE WHEN logtype IN ('LUNCH', 'BREAK') AND punchout IS NOT NULL AND punchout >= punchin
        THEN DATEDIFF(SECOND, punchin, punchout) ELSE 0 END
      ), 0)
    FROM dbo.attendance_logs
    WHERE userid = @userid
      AND attendancedate = @today;

    -- Resultset 1: Today summary + server time + holiday/leave info
    SELECT
      CONVERT(NVARCHAR(19), @now, 126) AS servernow,
      CONVERT(NVARCHAR(10), @today, 120) AS todaydate,
      a.id,
      @userid AS userid,
      CONVERT(NVARCHAR(19), a.firstpunchin, 126) AS firstpunchin,
      CONVERT(NVARCHAR(19), a.lastpunchout, 126) AS lastpunchout,
      ISNULL(a.totalminutes, 0) AS totalminutes,
      @todayWorkSec AS completedseconds,
      @todayBreakSec AS breakseconds,
      @todayLogCount AS logcount,
      CAST(CASE WHEN @activeLogId IS NOT NULL THEN 1 ELSE 0 END AS BIT) AS hasactivesession,
      @activeLogId AS activelogid,
      @activeLogType AS activelogtype,
      CONVERT(NVARCHAR(19), @activePunchIn, 126) AS activepunchin,
      CASE
        WHEN @activeLogType = 'WORK' THEN 'WORKING'
        WHEN @activeLogType = 'LUNCH' THEN 'LUNCH'
        WHEN @activeLogType = 'BREAK' THEN 'BREAK'
        WHEN a.id IS NOT NULL AND a.totalminutes >= 480 THEN 'PRESENT'
        WHEN a.id IS NOT NULL THEN 'HALF_DAY'
        WHEN lv.id IS NOT NULL THEN 'LEAVE'
        WHEN h.id IS NOT NULL THEN 'HOLIDAY'
        WHEN ((DATEDIFF(DAY, '1900-01-07', @today) % 7) + 7) % 7 = 0 THEN 'WEEK_OFF'
        ELSE 'NOT_PUNCHED_IN'
      END AS status,
      h.title AS holidaytitle,
      h.type AS holidaytype,
      lt.name AS leavetypename,
      lv.reason AS leavereason
    FROM dbo.[user] u
    LEFT JOIN dbo.attendance a
      ON a.userid = u.id AND a.attendancedate = @today
    OUTER APPLY (
      SELECT TOP 1 id, title, type
      FROM dbo.holiday
      WHERE isactive = 1
        AND @today BETWEEN fromdate AND todate
      ORDER BY id ASC
    ) h
    OUTER APPLY (
      SELECT TOP 1 id, leavetypeid, reason
      FROM dbo.leaves
      WHERE userid = u.id
        AND status = 'APPROVED'
        AND @today BETWEEN fromdate AND todate
      ORDER BY id ASC
    ) lv
    LEFT JOIN dbo.leave_types lt ON lt.id = lv.leavetypeid
    WHERE u.id = @userid;

    -- Resultset 2: Today's logs (WORK / LUNCH / BREAK)
    SELECT
      id,
      attendanceid,
      CONVERT(NVARCHAR(10), attendancedate, 120) AS attendancedate,
      logtype,
      CONVERT(NVARCHAR(19), punchin, 126) AS punchin,
      CONVERT(NVARCHAR(19), punchout, 126) AS punchout,
      durationminutes,
      CASE
        WHEN punchout IS NOT NULL AND punchout >= punchin
        THEN DATEDIFF(SECOND, punchin, punchout)
        ELSE NULL
      END AS durationseconds
    FROM dbo.attendance_logs
    WHERE userid = @userid
      AND attendancedate = @today
    ORDER BY punchin ASC, id ASC;

    RETURN;
  END

  IF @qtype = 'LAST_7_DAYS'
  BEGIN
    DECLARE @startDate DATE = DATEADD(DAY, -6, @today);
    DECLARE @joiningDate DATE;

    SELECT @joiningDate = joiningdate
    FROM dbo.[user]
    WHERE id = @userid;

    -- Resultset 1: Last 7 days daily summary (computed from attendance_logs)
    ;WITH Days AS (
      SELECT DATEADD(DAY, -n, @today) AS daydate
      FROM (VALUES (0),(1),(2),(3),(4),(5),(6)) AS v(n)
    ),
    LogTotals AS (
      SELECT
        attendancedate,
        COUNT(*) AS logcount,
        MAX(CASE WHEN punchout IS NULL THEN 1 ELSE 0 END) AS hasopen,
        MAX(CASE WHEN punchout IS NULL THEN logtype ELSE NULL END) AS openlogtype,
        ISNULL(SUM(
          CASE WHEN logtype = 'WORK' AND punchout IS NOT NULL AND punchout >= punchin
          THEN DATEDIFF(SECOND, punchin, punchout) ELSE 0 END
        ), 0) AS completedseconds,
        ISNULL(SUM(
          CASE WHEN logtype IN ('LUNCH', 'BREAK') AND punchout IS NOT NULL AND punchout >= punchin
          THEN DATEDIFF(SECOND, punchin, punchout) ELSE 0 END
        ), 0) AS breakseconds
      FROM dbo.attendance_logs
      WHERE userid = @userid
        AND attendancedate BETWEEN @startDate AND @today
      GROUP BY attendancedate
    )
    SELECT
      CONVERT(NVARCHAR(10), d.daydate, 120) AS attendancedate,
      DATENAME(WEEKDAY, d.daydate) AS dayname,
      CAST(CASE WHEN d.daydate = @today THEN 1 ELSE 0 END AS BIT) AS istoday,
      a.id AS attendanceid,
      CONVERT(NVARCHAR(19), a.firstpunchin, 126) AS firstpunchin,
      CONVERT(NVARCHAR(19), a.lastpunchout, 126) AS lastpunchout,
      ISNULL(a.totalminutes, 0) AS totalminutes,
      ISNULL(lg.completedseconds, 0) AS completedseconds,
      ISNULL(lg.breakseconds, 0) AS breakseconds,
      ISNULL(lg.logcount, 0) AS logcount,
      CAST(ISNULL(lg.hasopen, 0) AS BIT) AS hasopen,
      CASE
        WHEN ISNULL(lg.hasopen, 0) = 1 AND d.daydate = @today THEN ISNULL(lg.openlogtype, 'WORKING')
        WHEN ISNULL(lg.hasopen, 0) = 1 AND d.daydate < @today THEN 'MISSED_OUT'
        WHEN a.id IS NOT NULL AND (a.totalminutes >= 480 OR ISNULL(lg.completedseconds, 0) >= 28800) THEN 'PRESENT'
        WHEN a.id IS NOT NULL THEN 'HALF_DAY'
        WHEN lv.id IS NOT NULL THEN 'LEAVE'
        WHEN h.id IS NOT NULL THEN 'HOLIDAY'
        WHEN ((DATEDIFF(DAY, '1900-01-07', d.daydate) % 7) + 7) % 7 = 0 THEN 'WEEK_OFF'
        WHEN @joiningDate IS NOT NULL AND d.daydate < @joiningDate THEN 'NOT_JOINED'
        WHEN d.daydate = @today THEN 'NOT_PUNCHED_IN'
        ELSE 'ABSENT'
      END AS status,
      h.title AS holidaytitle,
      h.type AS holidaytype,
      lt.name AS leavetypename,
      lv.reason AS leavereason,
      CONVERT(NVARCHAR(19), @now, 126) AS servernow
    FROM Days d
    LEFT JOIN dbo.attendance a
      ON a.userid = @userid AND a.attendancedate = d.daydate
    LEFT JOIN LogTotals lg
      ON lg.attendancedate = d.daydate
    OUTER APPLY (
      SELECT TOP 1 id, title, type
      FROM dbo.holiday
      WHERE isactive = 1
        AND d.daydate BETWEEN fromdate AND todate
      ORDER BY id ASC
    ) h
    OUTER APPLY (
      SELECT TOP 1 id, leavetypeid, reason
      FROM dbo.leaves
      WHERE userid = @userid
        AND status = 'APPROVED'
        AND d.daydate BETWEEN fromdate AND todate
      ORDER BY id ASC
    ) lv
    LEFT JOIN dbo.leave_types lt ON lt.id = lv.leavetypeid
    ORDER BY d.daydate DESC;

    -- Resultset 2: All punch logs for the last 7 days
    SELECT
      id,
      attendanceid,
      CONVERT(NVARCHAR(10), attendancedate, 120) AS attendancedate,
      logtype,
      CONVERT(NVARCHAR(19), punchin, 126) AS punchin,
      CONVERT(NVARCHAR(19), punchout, 126) AS punchout,
      durationminutes,
      CASE
        WHEN punchout IS NOT NULL AND punchout >= punchin
        THEN DATEDIFF(SECOND, punchin, punchout)
        ELSE NULL
      END AS durationseconds
    FROM dbo.attendance_logs
    WHERE userid = @userid
      AND attendancedate BETWEEN @startDate AND @today
    ORDER BY attendancedate DESC, punchin ASC, id ASC;

    RETURN;
  END

  IF @qtype = 'MONTHLY_REPORT'
  BEGIN
    DECLARE @rptYear INT = ISNULL(NULLIF(@year, 0), YEAR(@today));
    DECLARE @rptMonth INT = ISNULL(NULLIF(@month, 0), MONTH(@today));

    IF @rptYear < 2000 OR @rptYear > 2100 OR @rptMonth < 1 OR @rptMonth > 12
    BEGIN
      RAISERROR('Invalid year or month.', 16, 1);
      RETURN;
    END

    DECLARE @monthStart DATE = DATEFROMPARTS(@rptYear, @rptMonth, 1);
    DECLARE @monthEnd DATE = EOMONTH(@monthStart);
    DECLARE @empJoiningDate DATE;

    SELECT @empJoiningDate = joiningdate
    FROM dbo.[user]
    WHERE id = @userid;

    -- Build temp table of all calendar days in the selected month with merged attendance/holiday/leave status
    DECLARE @MonthDays TABLE (
      daydate DATE PRIMARY KEY,
      daynumber INT,
      dayname NVARCHAR(20),
      istoday BIT,
      isfuture BIT,
      attendanceid INT NULL,
      firstpunchin DATETIME2 NULL,
      lastpunchout DATETIME2 NULL,
      totalminutes INT,
      completedseconds INT,
      breakseconds INT,
      logcount INT,
      hasopen BIT,
      status NVARCHAR(20),
      holidaytitle NVARCHAR(150) NULL,
      holidaytype NVARCHAR(50) NULL,
      leavetypename NVARCHAR(100) NULL,
      leavereason NVARCHAR(500) NULL,
      leavestatus NVARCHAR(20) NULL,
      leavehrreason NVARCHAR(500) NULL
    );

    ;WITH MonthCal AS (
      SELECT @monthStart AS daydate
      UNION ALL
      SELECT DATEADD(DAY, 1, daydate)
      FROM MonthCal
      WHERE daydate < @monthEnd
    ),
    MonthLogTotals AS (
      SELECT
        attendancedate,
        COUNT(*) AS logcount,
        MAX(CASE WHEN punchout IS NULL THEN 1 ELSE 0 END) AS hasopen,
        MAX(CASE WHEN punchout IS NULL THEN logtype ELSE NULL END) AS openlogtype,
        ISNULL(SUM(
          CASE WHEN logtype = 'WORK' AND punchout IS NOT NULL AND punchout >= punchin
          THEN DATEDIFF(SECOND, punchin, punchout) ELSE 0 END
        ), 0) AS completedseconds,
        ISNULL(SUM(
          CASE WHEN logtype IN ('LUNCH', 'BREAK') AND punchout IS NOT NULL AND punchout >= punchin
          THEN DATEDIFF(SECOND, punchin, punchout) ELSE 0 END
        ), 0) AS breakseconds
      FROM dbo.attendance_logs
      WHERE userid = @userid
        AND attendancedate BETWEEN @monthStart AND @monthEnd
      GROUP BY attendancedate
    )
    INSERT INTO @MonthDays (
      daydate, daynumber, dayname, istoday, isfuture,
      attendanceid, firstpunchin, lastpunchout,
      totalminutes, completedseconds, breakseconds, logcount, hasopen,
      status, holidaytitle, holidaytype,
      leavetypename, leavereason, leavestatus, leavehrreason
    )
    SELECT
      mc.daydate,
      DAY(mc.daydate),
      DATENAME(WEEKDAY, mc.daydate),
      CAST(CASE WHEN mc.daydate = @today THEN 1 ELSE 0 END AS BIT),
      CAST(CASE WHEN mc.daydate > @today THEN 1 ELSE 0 END AS BIT),
      a.id,
      a.firstpunchin,
      a.lastpunchout,
      ISNULL(a.totalminutes, 0),
      ISNULL(lg.completedseconds, 0),
      ISNULL(lg.breakseconds, 0),
      ISNULL(lg.logcount, 0),
      CAST(ISNULL(lg.hasopen, 0) AS BIT),
      CASE
        WHEN ISNULL(lg.hasopen, 0) = 1 AND mc.daydate = @today THEN ISNULL(lg.openlogtype, 'WORKING')
        WHEN ISNULL(lg.hasopen, 0) = 1 AND mc.daydate < @today THEN 'MISSED_OUT'
        WHEN a.id IS NOT NULL AND (a.totalminutes >= 480 OR ISNULL(lg.completedseconds, 0) >= 28800) THEN 'PRESENT'
        WHEN a.id IS NOT NULL THEN 'HALF_DAY'
        WHEN lv.id IS NOT NULL THEN 'LEAVE'
        WHEN h.id IS NOT NULL THEN 'HOLIDAY'
        WHEN ((DATEDIFF(DAY, '1900-01-07', mc.daydate) % 7) + 7) % 7 = 0 THEN 'WEEK_OFF'
        WHEN @empJoiningDate IS NOT NULL AND mc.daydate < @empJoiningDate THEN 'NOT_JOINED'
        WHEN mc.daydate = @today THEN 'NOT_PUNCHED_IN'
        WHEN mc.daydate > @today THEN 'UPCOMING'
        ELSE 'ABSENT'
      END,
      h.title,
      h.type,
      lt.name,
      lv.reason,
      lv.status,
      lv.hrreason
    FROM MonthCal mc
    LEFT JOIN dbo.attendance a
      ON a.userid = @userid AND a.attendancedate = mc.daydate
    LEFT JOIN MonthLogTotals lg
      ON lg.attendancedate = mc.daydate
    OUTER APPLY (
      SELECT TOP 1 id, title, type
      FROM dbo.holiday
      WHERE isactive = 1
        AND mc.daydate BETWEEN fromdate AND todate
      ORDER BY id ASC
    ) h
    OUTER APPLY (
      SELECT TOP 1 id, leavetypeid, reason, status, hrreason
      FROM dbo.leaves
      WHERE userid = @userid
        AND status = 'APPROVED'
        AND mc.daydate BETWEEN fromdate AND todate
      ORDER BY id ASC
    ) lv
    LEFT JOIN dbo.leave_types lt ON lt.id = lv.leavetypeid
    OPTION (MAXRECURSION 31);

    -- Resultset 1: Monthly summary KPIs
    SELECT
      @rptYear AS [year],
      @rptMonth AS [month],
      DATENAME(MONTH, @monthStart) AS monthname,
      DAY(@monthEnd) AS totaldaysinmonth,
      CONVERT(NVARCHAR(19), @now, 126) AS servernow,
      CONVERT(NVARCHAR(10), @today, 120) AS todaydate,
      ISNULL(SUM(CASE WHEN status = 'PRESENT' THEN 1 ELSE 0 END), 0) AS presentdays,
      ISNULL(SUM(CASE WHEN status = 'HALF_DAY' THEN 1 ELSE 0 END), 0) AS halfdays,
      ISNULL(SUM(CASE WHEN status = 'ABSENT' THEN 1 ELSE 0 END), 0) AS absentdays,
      ISNULL(SUM(CASE WHEN status = 'LEAVE' THEN 1 ELSE 0 END), 0) AS leavedays,
      ISNULL(SUM(CASE WHEN status = 'HOLIDAY' THEN 1 ELSE 0 END), 0) AS holidaydays,
      ISNULL(SUM(CASE WHEN status = 'WEEK_OFF' THEN 1 ELSE 0 END), 0) AS weekoffdays,
      ISNULL(SUM(CASE WHEN status = 'MISSED_OUT' THEN 1 ELSE 0 END), 0) AS missedoutdays,
      ISNULL(SUM(CASE WHEN status IN ('WORKING', 'LUNCH', 'BREAK') THEN 1 ELSE 0 END), 0) AS activeworkingdays,
      ISNULL(SUM(CASE WHEN status = 'UPCOMING' THEN 1 ELSE 0 END), 0) AS upcomingdays,
      ISNULL(SUM(completedseconds), 0) AS totalworkseconds,
      ISNULL(SUM(breakseconds), 0) AS totalbreakseconds,
      CASE
        WHEN SUM(CASE WHEN completedseconds > 0 THEN 1 ELSE 0 END) > 0
        THEN SUM(completedseconds) / SUM(CASE WHEN completedseconds > 0 THEN 1 ELSE 0 END)
        ELSE 0
      END AS avgworkseconds
    FROM @MonthDays;

    -- Resultset 2: Day-by-day rows (1..28/30/31)
    SELECT
      CONVERT(NVARCHAR(10), daydate, 120) AS attendancedate,
      daynumber,
      dayname,
      istoday,
      isfuture,
      attendanceid,
      CONVERT(NVARCHAR(19), firstpunchin, 126) AS firstpunchin,
      CONVERT(NVARCHAR(19), lastpunchout, 126) AS lastpunchout,
      totalminutes,
      completedseconds,
      breakseconds,
      logcount,
      hasopen,
      status,
      holidaytitle,
      holidaytype,
      leavetypename,
      leavereason,
      leavestatus,
      leavehrreason
    FROM @MonthDays
    ORDER BY daydate ASC;

    -- Resultset 3: All attendance logs (WORK / LUNCH / BREAK) of the month
    SELECT
      id,
      attendanceid,
      CONVERT(NVARCHAR(10), attendancedate, 120) AS attendancedate,
      logtype,
      CONVERT(NVARCHAR(19), punchin, 126) AS punchin,
      CONVERT(NVARCHAR(19), punchout, 126) AS punchout,
      durationminutes,
      CASE
        WHEN punchout IS NOT NULL AND punchout >= punchin
        THEN DATEDIFF(SECOND, punchin, punchout)
        ELSE NULL
      END AS durationseconds
    FROM dbo.attendance_logs
    WHERE userid = @userid
      AND attendancedate BETWEEN @monthStart AND @monthEnd
    ORDER BY attendancedate ASC, punchin ASC, id ASC;

    -- Resultset 4: All leaves overlapping this month (with clipped days in month)
    SELECT
      l.id,
      lt.name AS leavetypename,
      CONVERT(NVARCHAR(10), l.fromdate, 120) AS fromdate,
      CONVERT(NVARCHAR(10), l.todate, 120) AS todate,
      l.totaldays,
      DATEDIFF(
        DAY,
        CASE WHEN l.fromdate < @monthStart THEN @monthStart ELSE l.fromdate END,
        CASE WHEN l.todate > @monthEnd THEN @monthEnd ELSE l.todate END
      ) + 1 AS daysinmonth,
      l.reason,
      l.status,
      l.hrreason
    FROM dbo.leaves l
    LEFT JOIN dbo.leave_types lt ON lt.id = l.leavetypeid
    WHERE l.userid = @userid
      AND l.fromdate <= @monthEnd
      AND l.todate >= @monthStart
    ORDER BY l.fromdate ASC, l.id ASC;

    RETURN;
  END

  IF @qtype = 'HR_DAILY_REPORT'
  BEGIN
    DECLARE @targetDate DATE = ISNULL(@date, @today);
    DECLARE @dailySearch NVARCHAR(100) = LOWER(LTRIM(RTRIM(ISNULL(@search, ''))));

    -- Resultset 1: All active employees for the selected date
    ;WITH DayLogs AS (
      SELECT
        userid,
        COUNT(*) AS logcount,
        MAX(CASE WHEN punchout IS NULL THEN 1 ELSE 0 END) AS hasopen,
        MAX(CASE WHEN punchout IS NULL THEN logtype ELSE NULL END) AS openlogtype,
        ISNULL(SUM(
          CASE WHEN logtype = 'WORK' AND punchout IS NOT NULL AND punchout >= punchin
          THEN DATEDIFF(SECOND, punchin, punchout) ELSE 0 END
        ), 0) AS completedseconds,
        ISNULL(SUM(
          CASE WHEN logtype IN ('LUNCH', 'BREAK') AND punchout IS NOT NULL AND punchout >= punchin
          THEN DATEDIFF(SECOND, punchin, punchout) ELSE 0 END
        ), 0) AS breakseconds
      FROM dbo.attendance_logs
      WHERE attendancedate = @targetDate
      GROUP BY userid
    )
    SELECT
      u.id AS userid,
      u.name,
      u.email,
      u.departmentid,
      d.name AS departmentname,
      CONVERT(NVARCHAR(10), @targetDate, 120) AS attendancedate,
      DATENAME(WEEKDAY, @targetDate) AS dayname,
      CONVERT(NVARCHAR(19), a.firstpunchin, 126) AS firstpunchin,
      CONVERT(NVARCHAR(19), a.lastpunchout, 126) AS lastpunchout,
      ISNULL(a.totalminutes, 0) AS totalminutes,
      ISNULL(lg.completedseconds, 0) AS completedseconds,
      ISNULL(lg.breakseconds, 0) AS breakseconds,
      ISNULL(lg.logcount, 0) AS logcount,
      CAST(ISNULL(lg.hasopen, 0) AS BIT) AS hasopen,
      CASE
        WHEN ISNULL(lg.hasopen, 0) = 1 AND @targetDate = @today THEN ISNULL(lg.openlogtype, 'WORKING')
        WHEN ISNULL(lg.hasopen, 0) = 1 AND @targetDate < @today THEN 'MISSED_OUT'
        WHEN a.id IS NOT NULL AND (a.totalminutes >= 480 OR ISNULL(lg.completedseconds, 0) >= 28800) THEN 'PRESENT'
        WHEN a.id IS NOT NULL THEN 'HALF_DAY'
        WHEN lv.id IS NOT NULL THEN 'LEAVE'
        WHEN h.id IS NOT NULL THEN 'HOLIDAY'
        WHEN ((DATEDIFF(DAY, '1900-01-07', @targetDate) % 7) + 7) % 7 = 0 THEN 'WEEK_OFF'
        WHEN u.joiningdate IS NOT NULL AND @targetDate < u.joiningdate THEN 'NOT_JOINED'
        WHEN @targetDate = @today THEN 'NOT_PUNCHED_IN'
        WHEN @targetDate > @today THEN 'UPCOMING'
        ELSE 'ABSENT'
      END AS status,
      h.title AS holidaytitle,
      h.type AS holidaytype,
      lt.name AS leavetypename,
      lv.reason AS leavereason,
      lv.hrreason AS leavehrreason,
      CONVERT(NVARCHAR(19), @now, 126) AS servernow,
      CONVERT(NVARCHAR(10), @today, 120) AS todaydate
    FROM dbo.[user] u
    LEFT JOIN dbo.role r ON r.id = u.roleid
    LEFT JOIN dbo.department d ON d.id = u.departmentid
    LEFT JOIN dbo.attendance a
      ON a.userid = u.id AND a.attendancedate = @targetDate
    LEFT JOIN DayLogs lg
      ON lg.userid = u.id
    OUTER APPLY (
      SELECT TOP 1 id, title, type
      FROM dbo.holiday
      WHERE isactive = 1
        AND @targetDate BETWEEN fromdate AND todate
      ORDER BY id ASC
    ) h
    OUTER APPLY (
      SELECT TOP 1 id, leavetypeid, reason, hrreason
      FROM dbo.leaves
      WHERE userid = u.id
        AND status = 'APPROVED'
        AND @targetDate BETWEEN fromdate AND todate
      ORDER BY id ASC
    ) lv
    LEFT JOIN dbo.leave_types lt ON lt.id = lv.leavetypeid
    WHERE u.isactive = 1
      AND LOWER(ISNULL(r.name, '')) <> 'hr'
      AND (@userid IS NULL OR @userid = 0 OR u.id = @userid)
      AND (
        @departmentid IS NULL OR @departmentid = 0
        OR (@departmentid = -1 AND u.departmentid IS NULL)
        OR (@departmentid > 0 AND u.departmentid = @departmentid)
      )
      AND (
        @dailySearch = ''
        OR LOWER(u.name) LIKE '%' + @dailySearch + '%'
        OR LOWER(u.email) LIKE '%' + @dailySearch + '%'
        OR LOWER(ISNULL(d.name, '')) LIKE '%' + @dailySearch + '%'
      )
    ORDER BY u.name ASC;

    -- Resultset 2: Logs for all filtered employees on @targetDate
    SELECT
      lg.id,
      lg.attendanceid,
      lg.userid,
      CONVERT(NVARCHAR(10), lg.attendancedate, 120) AS attendancedate,
      lg.logtype,
      CONVERT(NVARCHAR(19), lg.punchin, 126) AS punchin,
      CONVERT(NVARCHAR(19), lg.punchout, 126) AS punchout,
      lg.durationminutes,
      CASE
        WHEN lg.punchout IS NOT NULL AND lg.punchout >= lg.punchin
        THEN DATEDIFF(SECOND, lg.punchin, lg.punchout)
        ELSE NULL
      END AS durationseconds
    FROM dbo.attendance_logs lg
    INNER JOIN dbo.[user] u ON u.id = lg.userid
    LEFT JOIN dbo.role r ON r.id = u.roleid
    LEFT JOIN dbo.department d ON d.id = u.departmentid
    WHERE lg.attendancedate = @targetDate
      AND u.isactive = 1
      AND LOWER(ISNULL(r.name, '')) <> 'hr'
      AND (@userid IS NULL OR @userid = 0 OR u.id = @userid)
      AND (
        @departmentid IS NULL OR @departmentid = 0
        OR (@departmentid = -1 AND u.departmentid IS NULL)
        OR (@departmentid > 0 AND u.departmentid = @departmentid)
      )
      AND (
        @dailySearch = ''
        OR LOWER(u.name) LIKE '%' + @dailySearch + '%'
        OR LOWER(u.email) LIKE '%' + @dailySearch + '%'
        OR LOWER(ISNULL(d.name, '')) LIKE '%' + @dailySearch + '%'
      )
    ORDER BY lg.userid ASC, lg.punchin ASC, lg.id ASC;

    RETURN;
  END

  IF @qtype = 'HR_MONTHLY_REPORT'
  BEGIN
    DECLARE @hrYear INT = ISNULL(NULLIF(@year, 0), YEAR(@today));
    DECLARE @hrMonth INT = ISNULL(NULLIF(@month, 0), MONTH(@today));
    DECLARE @hrSearch NVARCHAR(100) = LOWER(LTRIM(RTRIM(ISNULL(@search, ''))));

    IF @hrYear < 2000 OR @hrYear > 2100 OR @hrMonth < 1 OR @hrMonth > 12
    BEGIN
      RAISERROR('Invalid year or month.', 16, 1);
      RETURN;
    END

    DECLARE @hrMonthStart DATE = DATEFROMPARTS(@hrYear, @hrMonth, 1);
    DECLARE @hrMonthEnd DATE = EOMONTH(@hrMonthStart);

    DECLARE @FilteredUsers TABLE (
      userid INT PRIMARY KEY,
      name NVARCHAR(100),
      email NVARCHAR(150),
      departmentid INT NULL,
      departmentname NVARCHAR(100) NULL,
      joiningdate DATE NULL
    );

    INSERT INTO @FilteredUsers (userid, name, email, departmentid, departmentname, joiningdate)
    SELECT
      u.id,
      u.name,
      u.email,
      u.departmentid,
      d.name,
      u.joiningdate
    FROM dbo.[user] u
    LEFT JOIN dbo.role r ON r.id = u.roleid
    LEFT JOIN dbo.department d ON d.id = u.departmentid
    WHERE u.isactive = 1
      AND LOWER(ISNULL(r.name, '')) <> 'hr'
      AND (@userid IS NULL OR @userid = 0 OR u.id = @userid)
      AND (
        @departmentid IS NULL OR @departmentid = 0
        OR (@departmentid = -1 AND u.departmentid IS NULL)
        OR (@departmentid > 0 AND u.departmentid = @departmentid)
      )
      AND (
        @hrSearch = ''
        OR LOWER(u.name) LIKE '%' + @hrSearch + '%'
        OR LOWER(u.email) LIKE '%' + @hrSearch + '%'
        OR LOWER(ISNULL(d.name, '')) LIKE '%' + @hrSearch + '%'
      );

    DECLARE @HrMatrix TABLE (
      userid INT,
      daydate DATE,
      daynumber INT,
      dayname NVARCHAR(20),
      istoday BIT,
      isfuture BIT,
      firstpunchin DATETIME2 NULL,
      lastpunchout DATETIME2 NULL,
      completedseconds INT,
      breakseconds INT,
      logcount INT,
      hasopen BIT,
      status NVARCHAR(20),
      holidaytitle NVARCHAR(150) NULL,
      holidaytype NVARCHAR(50) NULL,
      leavetypename NVARCHAR(100) NULL,
      leavereason NVARCHAR(500) NULL,
      leavehrreason NVARCHAR(500) NULL,
      PRIMARY KEY (userid, daydate)
    );

    ;WITH HrCal AS (
      SELECT @hrMonthStart AS daydate
      UNION ALL
      SELECT DATEADD(DAY, 1, daydate)
      FROM HrCal
      WHERE daydate < @hrMonthEnd
    ),
    HrLogTotals AS (
      SELECT
        lg.userid,
        lg.attendancedate,
        COUNT(*) AS logcount,
        MAX(CASE WHEN lg.punchout IS NULL THEN 1 ELSE 0 END) AS hasopen,
        MAX(CASE WHEN lg.punchout IS NULL THEN lg.logtype ELSE NULL END) AS openlogtype,
        ISNULL(SUM(
          CASE WHEN lg.logtype = 'WORK' AND lg.punchout IS NOT NULL AND lg.punchout >= lg.punchin
          THEN DATEDIFF(SECOND, lg.punchin, lg.punchout) ELSE 0 END
        ), 0) AS completedseconds,
        ISNULL(SUM(
          CASE WHEN lg.logtype IN ('LUNCH', 'BREAK') AND lg.punchout IS NOT NULL AND lg.punchout >= lg.punchin
          THEN DATEDIFF(SECOND, lg.punchin, lg.punchout) ELSE 0 END
        ), 0) AS breakseconds
      FROM dbo.attendance_logs lg
      INNER JOIN @FilteredUsers fu ON fu.userid = lg.userid
      WHERE lg.attendancedate BETWEEN @hrMonthStart AND @hrMonthEnd
      GROUP BY lg.userid, lg.attendancedate
    )
    INSERT INTO @HrMatrix (
      userid, daydate, daynumber, dayname, istoday, isfuture,
      firstpunchin, lastpunchout, completedseconds, breakseconds, logcount, hasopen,
      status, holidaytitle, holidaytype, leavetypename, leavereason, leavehrreason
    )
    SELECT
      fu.userid,
      c.daydate,
      DAY(c.daydate),
      DATENAME(WEEKDAY, c.daydate),
      CAST(CASE WHEN c.daydate = @today THEN 1 ELSE 0 END AS BIT),
      CAST(CASE WHEN c.daydate > @today THEN 1 ELSE 0 END AS BIT),
      a.firstpunchin,
      a.lastpunchout,
      ISNULL(lg.completedseconds, 0),
      ISNULL(lg.breakseconds, 0),
      ISNULL(lg.logcount, 0),
      CAST(ISNULL(lg.hasopen, 0) AS BIT),
      CASE
        WHEN ISNULL(lg.hasopen, 0) = 1 AND c.daydate = @today THEN ISNULL(lg.openlogtype, 'WORKING')
        WHEN ISNULL(lg.hasopen, 0) = 1 AND c.daydate < @today THEN 'MISSED_OUT'
        WHEN a.id IS NOT NULL AND (a.totalminutes >= 480 OR ISNULL(lg.completedseconds, 0) >= 28800) THEN 'PRESENT'
        WHEN a.id IS NOT NULL THEN 'HALF_DAY'
        WHEN lv.id IS NOT NULL THEN 'LEAVE'
        WHEN h.id IS NOT NULL THEN 'HOLIDAY'
        WHEN ((DATEDIFF(DAY, '1900-01-07', c.daydate) % 7) + 7) % 7 = 0 THEN 'WEEK_OFF'
        WHEN fu.joiningdate IS NOT NULL AND c.daydate < fu.joiningdate THEN 'NOT_JOINED'
        WHEN c.daydate = @today THEN 'NOT_PUNCHED_IN'
        WHEN c.daydate > @today THEN 'UPCOMING'
        ELSE 'ABSENT'
      END,
      h.title,
      h.type,
      lt.name,
      lv.reason,
      lv.hrreason
    FROM @FilteredUsers fu
    CROSS JOIN HrCal c
    LEFT JOIN dbo.attendance a
      ON a.userid = fu.userid AND a.attendancedate = c.daydate
    LEFT JOIN HrLogTotals lg
      ON lg.userid = fu.userid AND lg.attendancedate = c.daydate
    OUTER APPLY (
      SELECT TOP 1 id, title, type
      FROM dbo.holiday
      WHERE isactive = 1
        AND c.daydate BETWEEN fromdate AND todate
      ORDER BY id ASC
    ) h
    OUTER APPLY (
      SELECT TOP 1 id, leavetypeid, reason, hrreason
      FROM dbo.leaves
      WHERE userid = fu.userid
        AND status = 'APPROVED'
        AND c.daydate BETWEEN fromdate AND todate
      ORDER BY id ASC
    ) lv
    LEFT JOIN dbo.leave_types lt ON lt.id = lv.leavetypeid
    OPTION (MAXRECURSION 31);

    -- Resultset 1: Meta
    SELECT
      @hrYear AS [year],
      @hrMonth AS [month],
      DATENAME(MONTH, @hrMonthStart) AS monthname,
      DAY(@hrMonthEnd) AS totaldaysinmonth,
      CONVERT(NVARCHAR(19), @now, 126) AS servernow,
      CONVERT(NVARCHAR(10), @today, 120) AS todaydate;

    -- Resultset 2: Per-employee summary
    SELECT
      fu.userid,
      fu.name,
      fu.email,
      fu.departmentid,
      fu.departmentname,
      ISNULL(SUM(CASE WHEN m.status = 'PRESENT' THEN 1 ELSE 0 END), 0) AS presentdays,
      ISNULL(SUM(CASE WHEN m.status = 'HALF_DAY' THEN 1 ELSE 0 END), 0) AS halfdays,
      ISNULL(SUM(CASE WHEN m.status = 'ABSENT' THEN 1 ELSE 0 END), 0) AS absentdays,
      ISNULL(SUM(CASE WHEN m.status = 'LEAVE' THEN 1 ELSE 0 END), 0) AS leavedays,
      ISNULL(SUM(CASE WHEN m.status = 'HOLIDAY' THEN 1 ELSE 0 END), 0) AS holidaydays,
      ISNULL(SUM(CASE WHEN m.status = 'WEEK_OFF' THEN 1 ELSE 0 END), 0) AS weekoffdays,
      ISNULL(SUM(CASE WHEN m.status = 'MISSED_OUT' THEN 1 ELSE 0 END), 0) AS missedoutdays,
      ISNULL(SUM(m.completedseconds), 0) AS totalworkseconds,
      ISNULL(SUM(m.breakseconds), 0) AS totalbreakseconds,
      CASE
        WHEN SUM(CASE WHEN m.completedseconds > 0 THEN 1 ELSE 0 END) > 0
        THEN SUM(m.completedseconds) / SUM(CASE WHEN m.completedseconds > 0 THEN 1 ELSE 0 END)
        ELSE 0
      END AS avgworkseconds
    FROM @FilteredUsers fu
    LEFT JOIN @HrMatrix m ON m.userid = fu.userid
    GROUP BY fu.userid, fu.name, fu.email, fu.departmentid, fu.departmentname
    ORDER BY fu.name ASC;

    -- Resultset 3: All Employee x Day cells
    SELECT
      userid,
      CONVERT(NVARCHAR(10), daydate, 120) AS attendancedate,
      daynumber,
      dayname,
      istoday,
      isfuture,
      CONVERT(NVARCHAR(19), firstpunchin, 126) AS firstpunchin,
      CONVERT(NVARCHAR(19), lastpunchout, 126) AS lastpunchout,
      completedseconds,
      breakseconds,
      logcount,
      hasopen,
      status,
      holidaytitle,
      holidaytype,
      leavetypename,
      leavereason,
      leavehrreason
    FROM @HrMatrix
    ORDER BY userid ASC, daydate ASC;

    -- Resultset 4: All logs of the month for filtered employees
    SELECT
      lg.id,
      lg.attendanceid,
      lg.userid,
      CONVERT(NVARCHAR(10), lg.attendancedate, 120) AS attendancedate,
      lg.logtype,
      CONVERT(NVARCHAR(19), lg.punchin, 126) AS punchin,
      CONVERT(NVARCHAR(19), lg.punchout, 126) AS punchout,
      lg.durationminutes,
      CASE
        WHEN lg.punchout IS NOT NULL AND lg.punchout >= lg.punchin
        THEN DATEDIFF(SECOND, lg.punchin, lg.punchout)
        ELSE NULL
      END AS durationseconds
    FROM dbo.attendance_logs lg
    INNER JOIN @FilteredUsers fu ON fu.userid = lg.userid
    WHERE lg.attendancedate BETWEEN @hrMonthStart AND @hrMonthEnd
    ORDER BY lg.userid ASC, lg.attendancedate ASC, lg.punchin ASC, lg.id ASC;

    RETURN;
  END

  RAISERROR('Invalid @qtype for sp_attendance.', 16, 1);
END
GO

-- ============================================
-- 8. Stored Procedure: dbo.sp_dashboard
-- @qtype: 'HR' | 'EMPLOYEE'
-- Returns compact overview data for HR and Employee dashboards
-- ============================================

IF OBJECT_ID('dbo.sp_dashboard', 'P') IS NOT NULL
  DROP PROCEDURE dbo.sp_dashboard;
GO

CREATE PROCEDURE dbo.sp_dashboard
  @qtype NVARCHAR(50),
  @userid INT = NULL
AS
BEGIN
  SET NOCOUNT ON;

  DECLARE @now DATETIME2 = GETDATE();
  DECLARE @today DATE = CAST(@now AS DATE);
  DECLARE @monthStart DATE = DATEFROMPARTS(YEAR(@today), MONTH(@today), 1);
  DECLARE @monthEnd DATE = EOMONTH(@monthStart);

  IF @qtype = 'HR'
  BEGIN
    -- Resultset 1: Compact HR summary counts + today's attendance snapshot
    DECLARE @totalUsers INT = (SELECT COUNT(*) FROM dbo.[user]);
    DECLARE @activeUsers INT = (SELECT COUNT(*) FROM dbo.[user] WHERE isactive = 1);
    DECLARE @unassignedUsers INT = (SELECT COUNT(*) FROM dbo.[user] WHERE departmentid IS NULL);
    DECLARE @totalDepartments INT = (SELECT COUNT(*) FROM dbo.department);
    DECLARE @activeDepartments INT = (SELECT COUNT(*) FROM dbo.department WHERE isactive = 1);
    DECLARE @pendingLeaves INT = (
      SELECT COUNT(*)
      FROM dbo.leaves l
      LEFT JOIN dbo.[user] u ON u.id = l.userid
      LEFT JOIN dbo.role r ON r.id = u.roleid
      WHERE l.status = 'PENDING'
        AND LOWER(ISNULL(r.name, '')) <> 'hr'
    );

    DECLARE @activeEmployeeCount INT = (
      SELECT COUNT(*)
      FROM dbo.[user] u
      LEFT JOIN dbo.role r ON r.id = u.roleid
      WHERE u.isactive = 1
        AND LOWER(ISNULL(r.name, '')) <> 'hr'
    );
    DECLARE @todayPresent INT = (
      SELECT COUNT(DISTINCT a.userid)
      FROM dbo.attendance a
      INNER JOIN dbo.[user] u ON u.id = a.userid
      LEFT JOIN dbo.role r ON r.id = u.roleid
      WHERE a.attendancedate = @today
        AND u.isactive = 1
        AND LOWER(ISNULL(r.name, '')) <> 'hr'
    );
    DECLARE @todayOnLeave INT = (
      SELECT COUNT(DISTINCT l.userid)
      FROM dbo.leaves l
      INNER JOIN dbo.[user] u ON u.id = l.userid
      LEFT JOIN dbo.role r ON r.id = u.roleid
      WHERE l.status = 'APPROVED'
        AND @today BETWEEN l.fromdate AND l.todate
        AND u.isactive = 1
        AND LOWER(ISNULL(r.name, '')) <> 'hr'
        AND NOT EXISTS (
          SELECT 1 FROM dbo.attendance a
          WHERE a.userid = l.userid AND a.attendancedate = @today
        )
    );
    DECLARE @todayIsHoliday BIT = CASE
      WHEN EXISTS (SELECT 1 FROM dbo.holiday WHERE isactive = 1 AND @today BETWEEN fromdate AND todate)
      THEN 1 ELSE 0
    END;
    DECLARE @todayNotPunchedIn INT = CASE
      WHEN @activeEmployeeCount - @todayPresent - @todayOnLeave > 0
      THEN @activeEmployeeCount - @todayPresent - @todayOnLeave
      ELSE 0
    END;

    SELECT
      CONVERT(NVARCHAR(10), @today, 120) AS todaydate,
      @totalUsers AS totalusers,
      @activeUsers AS activeusers,
      @unassignedUsers AS unassignedusers,
      @totalDepartments AS totaldepartments,
      @activeDepartments AS activedepartments,
      @pendingLeaves AS pendingleaves,
      @activeEmployeeCount AS activeemployees,
      @todayPresent AS todaypresent,
      @todayOnLeave AS todayonleave,
      @todayNotPunchedIn AS todaynotpunchedin,
      @todayIsHoliday AS todayisholiday;

    -- Resultset 2: Next 2 upcoming holidays
    SELECT TOP 2
      id,
      title,
      CONVERT(NVARCHAR(10), fromdate, 120) AS fromdate,
      type
    FROM dbo.holiday
    WHERE isactive = 1
      AND todate >= @today
    ORDER BY fromdate ASC, id ASC;

    -- Resultset 3: Next 2 upcoming birthdays
    ;WITH BdayBase AS (
      SELECT
        id,
        name,
        dob,
        CASE
          WHEN MONTH(dob) = 2 AND DAY(dob) = 29
            AND NOT ((YEAR(@today) % 4 = 0 AND YEAR(@today) % 100 <> 0) OR (YEAR(@today) % 400 = 0))
          THEN DATEFROMPARTS(YEAR(@today), 2, 28)
          ELSE DATEFROMPARTS(YEAR(@today), MONTH(dob), DAY(dob))
        END AS thisyear
      FROM dbo.[user]
      WHERE isactive = 1
        AND dob IS NOT NULL
    ),
    BdayNext AS (
      SELECT
        id,
        name,
        CASE
          WHEN thisyear < @today THEN
            CASE
              WHEN MONTH(dob) = 2 AND DAY(dob) = 29
                AND NOT (((YEAR(@today) + 1) % 4 = 0 AND (YEAR(@today) + 1) % 100 <> 0) OR ((YEAR(@today) + 1) % 400 = 0))
              THEN DATEFROMPARTS(YEAR(@today) + 1, 2, 28)
              ELSE DATEFROMPARTS(YEAR(@today) + 1, MONTH(dob), DAY(dob))
            END
          ELSE thisyear
        END AS nextbirthday
      FROM BdayBase
    )
    SELECT TOP 2
      id,
      name,
      CONVERT(NVARCHAR(10), nextbirthday, 120) AS nextbirthday,
      DATEDIFF(DAY, @today, nextbirthday) AS daysleft,
      CAST(CASE WHEN nextbirthday = @today THEN 1 ELSE 0 END AS BIT) AS istoday
    FROM BdayNext
    ORDER BY DATEDIFF(DAY, @today, nextbirthday) ASC, name ASC;

    RETURN;
  END

  IF @qtype = 'EMPLOYEE'
  BEGIN
    IF @userid IS NULL OR NOT EXISTS (SELECT 1 FROM dbo.[user] WHERE id = @userid AND isactive = 1)
    BEGIN
      RAISERROR('Employee not found or inactive.', 16, 1);
      RETURN;
    END

    DECLARE @empActiveType NVARCHAR(20) = NULL;
    SELECT TOP 1 @empActiveType = logtype
    FROM dbo.attendance_logs
    WHERE userid = @userid
      AND attendancedate = @today
      AND punchout IS NULL
    ORDER BY punchin DESC, id DESC;

    DECLARE @empTodayWorkSec INT = ISNULL((
      SELECT SUM(
        CASE WHEN logtype = 'WORK' AND punchout IS NOT NULL AND punchout >= punchin
        THEN DATEDIFF(SECOND, punchin, punchout) ELSE 0 END
      )
      FROM dbo.attendance_logs
      WHERE userid = @userid AND attendancedate = @today
    ), 0);

    DECLARE @empMonthPresent INT = (
      SELECT COUNT(*)
      FROM dbo.attendance
      WHERE userid = @userid
        AND attendancedate BETWEEN @monthStart AND @monthEnd
        AND totalminutes >= 480
    );
    DECLARE @empMonthHalf INT = (
      SELECT COUNT(*)
      FROM dbo.attendance
      WHERE userid = @userid
        AND attendancedate BETWEEN @monthStart AND @monthEnd
        AND totalminutes < 480
        AND NOT EXISTS (
          SELECT 1 FROM dbo.attendance_logs lg
          WHERE lg.attendanceid = attendance.id AND lg.punchout IS NULL
        )
    );
    DECLARE @empMonthWorkSec INT = ISNULL((
      SELECT SUM(
        CASE WHEN logtype = 'WORK' AND punchout IS NOT NULL AND punchout >= punchin
        THEN DATEDIFF(SECOND, punchin, punchout) ELSE 0 END
      )
      FROM dbo.attendance_logs
      WHERE userid = @userid
        AND attendancedate BETWEEN @monthStart AND @monthEnd
    ), 0);

    DECLARE @empPendingLeaves INT = (
      SELECT COUNT(*)
      FROM dbo.leaves
      WHERE userid = @userid AND status = 'PENDING'
    );
    DECLARE @empApprovedLeaveDays DECIMAL(5,1) = ISNULL((
      SELECT SUM(totaldays)
      FROM dbo.leaves
      WHERE userid = @userid
        AND status = 'APPROVED'
        AND YEAR(fromdate) = YEAR(@today)
    ), 0);

    -- Resultset 1: Compact employee overview
    SELECT
      CONVERT(NVARCHAR(10), @today, 120) AS todaydate,
      u.name,
      u.email,
      d.name AS departmentname,
      CASE
        WHEN @empActiveType = 'WORK' THEN 'WORKING'
        WHEN @empActiveType = 'LUNCH' THEN 'LUNCH'
        WHEN @empActiveType = 'BREAK' THEN 'BREAK'
        WHEN a.id IS NOT NULL AND a.totalminutes >= 480 THEN 'PRESENT'
        WHEN a.id IS NOT NULL THEN 'HALF_DAY'
        WHEN lv.id IS NOT NULL THEN 'LEAVE'
        WHEN h.id IS NOT NULL THEN 'HOLIDAY'
        WHEN ((DATEDIFF(DAY, '1900-01-07', @today) % 7) + 7) % 7 = 0 THEN 'WEEK_OFF'
        ELSE 'NOT_PUNCHED_IN'
      END AS todaystatus,
      @empTodayWorkSec AS todayworkseconds,
      @empMonthPresent AS monthpresentdays,
      @empMonthHalf AS monthhalfdays,
      @empMonthWorkSec AS monthworkseconds,
      @empPendingLeaves AS pendingleaves,
      @empApprovedLeaveDays AS approvedleavedays
    FROM dbo.[user] u
    LEFT JOIN dbo.department d ON d.id = u.departmentid
    LEFT JOIN dbo.attendance a ON a.userid = u.id AND a.attendancedate = @today
    OUTER APPLY (
      SELECT TOP 1 id FROM dbo.holiday
      WHERE isactive = 1 AND @today BETWEEN fromdate AND todate
    ) h
    OUTER APPLY (
      SELECT TOP 1 id FROM dbo.leaves
      WHERE userid = u.id AND status = 'APPROVED' AND @today BETWEEN fromdate AND todate
    ) lv
    WHERE u.id = @userid;

    -- Resultset 2: Next 2 upcoming holidays
    SELECT TOP 2
      id,
      title,
      CONVERT(NVARCHAR(10), fromdate, 120) AS fromdate,
      type
    FROM dbo.holiday
    WHERE isactive = 1
      AND todate >= @today
    ORDER BY fromdate ASC, id ASC;

    -- Resultset 3: Next 2 upcoming birthdays
    ;WITH EmpBdayBase AS (
      SELECT
        id,
        name,
        dob,
        CASE
          WHEN MONTH(dob) = 2 AND DAY(dob) = 29
            AND NOT ((YEAR(@today) % 4 = 0 AND YEAR(@today) % 100 <> 0) OR (YEAR(@today) % 400 = 0))
          THEN DATEFROMPARTS(YEAR(@today), 2, 28)
          ELSE DATEFROMPARTS(YEAR(@today), MONTH(dob), DAY(dob))
        END AS thisyear
      FROM dbo.[user]
      WHERE isactive = 1
        AND dob IS NOT NULL
    ),
    EmpBdayNext AS (
      SELECT
        id,
        name,
        CASE
          WHEN thisyear < @today THEN
            CASE
              WHEN MONTH(dob) = 2 AND DAY(dob) = 29
                AND NOT (((YEAR(@today) + 1) % 4 = 0 AND (YEAR(@today) + 1) % 100 <> 0) OR ((YEAR(@today) + 1) % 400 = 0))
              THEN DATEFROMPARTS(YEAR(@today) + 1, 2, 28)
              ELSE DATEFROMPARTS(YEAR(@today) + 1, MONTH(dob), DAY(dob))
            END
          ELSE thisyear
        END AS nextbirthday
      FROM EmpBdayBase
    )
    SELECT TOP 2
      id,
      name,
      CONVERT(NVARCHAR(10), nextbirthday, 120) AS nextbirthday,
      DATEDIFF(DAY, @today, nextbirthday) AS daysleft,
      CAST(CASE WHEN nextbirthday = @today THEN 1 ELSE 0 END AS BIT) AS istoday
    FROM EmpBdayNext
    ORDER BY DATEDIFF(DAY, @today, nextbirthday) ASC, name ASC;

    RETURN;
  END

  RAISERROR('Invalid @qtype for sp_dashboard. Use HR or EMPLOYEE.', 16, 1);
END
GO
